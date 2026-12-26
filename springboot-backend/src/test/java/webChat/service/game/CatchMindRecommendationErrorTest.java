package webChat.service.game;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.LoggerFactory;
import org.springframework.test.util.ReflectionTestUtils;
import webChat.config.CatchMindConfig;
import webChat.exception.ChatForYouException;
import webChat.model.game.GameSubjects;
import webChat.model.redis.DataType;
import webChat.model.room.KurentoRoom;
import webChat.service.game.impl.CatchMindServiceImpl;
import webChat.service.game.fixture.CatchMindFixture;
import webChat.service.redis.RedisService;
import webChat.utils.HttpUtil;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class CatchMindRecommendationErrorTest {

    @Mock
    private CatchMindConfig catchMindConfig;
    @Mock
    private RedisService redisService;
    @Mock
    private GameUtilService gameUtilService;
    @InjectMocks
    private CatchMindServiceImpl service;

    private HttpServer server;
    private volatile int status;
    private volatile String body;
    private Logger httpLogger;
    private Level originalLogLevel;
    private ListAppender<ILoggingEvent> httpLogs;

    @BeforeEach
    void setUp() throws Exception {
        httpLogger = (Logger) LoggerFactory.getLogger(HttpUtil.class);
        originalLogLevel = httpLogger.getLevel();
        httpLogger.setLevel(Level.DEBUG);
        httpLogs = new ListAppender<>();
        httpLogs.start();
        httpLogger.addAppender(httpLogs);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] response = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
            exchange.sendResponseHeaders(status, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
        given(catchMindConfig.getUrl()).willReturn("http://127.0.0.1:" + server.getAddress().getPort());
        ReflectionTestUtils.setField(service, "gameTitleUrl", "/titles");
        ReflectionTestUtils.setField(service, "gameSubjectUrl", "/subjects");
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
        httpLogger.detachAppender(httpLogs);
        httpLogs.stop();
        httpLogger.setLevel(originalLogLevel);
    }

    @Test
    void getTitles_whenQuotaExceeded_propagatesSafeGameError() {
        // given
        status = 429;
        body = CatchMindFixture.quotaResponseWithPrivateMessage();

        // when & then
        assertThatThrownBy(() -> service.getTitles())
                .isInstanceOfSatisfying(ChatForYouException.class, error -> {
                    assertThat(error).isNotNull();
                    assertThat(error.getErrorCode().getCode()).isEqualTo("G002");
                    assertThat(error.getErrorCode().getStatus().value()).isEqualTo(429);
                    assertThat(error.getDetail()).isNull();
                    assertThat(error.getCause()).isNull();
                    assertThat(error.getMessage()).doesNotContain(CatchMindFixture.PRIVATE_PROVIDER_SENTINEL);
                });
        assertThat(httpLogs.list).noneMatch(event -> event.getFormattedMessage()
                .contains(CatchMindFixture.PRIVATE_PROVIDER_SENTINEL));
    }

    @ParameterizedTest
    @MethodSource("webChat.service.game.fixture.CatchMindFixture#unknownRateLimitResponses")
    void getTitles_whenUnknownRateLimit_propagatesNeutralGameError(String response) {
        // given
        status = 429;
        body = response;

        // when & then
        assertThatThrownBy(() -> service.getTitles())
                .isInstanceOfSatisfying(ChatForYouException.class, error -> {
                    assertThat(error).isNotNull();
                    assertThat(error.getErrorCode().getCode()).isEqualTo("G003");
                    assertThat(error.getErrorCode().getStatus().value()).isEqualTo(429);
                    assertThat(error.getDetail()).isNull();
                });
    }

    @Test
    void getSubjects_whenQuotaExceeded_propagatesWithoutPersisting() {
        // given
        status = 429;
        body = CatchMindFixture.quotaResponse();
        KurentoRoom room = prepareRoom();

        // when & then
        assertThatThrownBy(() -> service.getSubjects("room-test", CatchMindFixture.subjectRequest()))
                .isInstanceOfSatisfying(ChatForYouException.class, error -> {
                    assertThat(error).isNotNull();
                    assertThat(error.getErrorCode().getCode()).isEqualTo("G002");
                    assertThat(error.getErrorCode().getStatus().value()).isEqualTo(429);
                    assertThat(error.getDetail()).isNull();
                });
        verify(redisService, never()).updateChatRoom(room);
    }

    @Test
    void getSubjects_whenUnknownRateLimit_propagatesNeutralError() {
        // given
        status = 429;
        body = CatchMindFixture.invalidResponse();
        prepareRoom();

        // when & then
        assertThatThrownBy(() -> service.getSubjects("room-test", CatchMindFixture.subjectRequest()))
                .isInstanceOfSatisfying(ChatForYouException.class, error -> {
                    assertThat(error).isNotNull();
                    assertThat(error.getErrorCode().getCode()).isEqualTo("G003");
                });
    }

    @Test
    void getTitles_whenSuccessful_preservesResponse() {
        // given
        status = 200;
        body = CatchMindFixture.titlesResponse();

        // when
        List<String> titles = service.getTitles().getTitles();

        // then
        assertThat(titles).containsExactly("동물");
    }

    @Test
    void getSubjects_whenSuccessful_preservesResponseAndPersistence() {
        // given
        status = 200;
        body = CatchMindFixture.subjectsResponse();
        KurentoRoom room = prepareRoom();

        // when
        GameSubjects subjects = service.getSubjects("room-test", CatchMindFixture.subjectRequest());

        // then
        assertThat(subjects.getSubjects()).containsExactly("고양이");
        assertThat(subjects.getBeforeSubjects()).containsExactly("고양이");
        verify(redisService).updateChatRoom(room);
    }

    @Test
    void getTitles_whenNonRateLimitFailure_preservesFallback() {
        // given
        status = 503;
        body = CatchMindFixture.quotaResponse();

        // when
        List<String> titles = service.getTitles().getTitles();

        // then
        assertThat(titles).containsExactly("동물", "식물", "애니메이션", "게임", "영화");
    }

    @Test
    void getSubjects_whenNonRateLimitFailure_preservesFallback() {
        // given
        status = 503;
        body = CatchMindFixture.quotaResponse();
        KurentoRoom room = prepareRoom();

        // when
        GameSubjects subjects = service.getSubjects("room-test", CatchMindFixture.subjectRequest());

        // then
        assertThat(subjects.getSubjects()).containsExactly("히오스", "롤", "메이플스토리", "슈퍼마리오", "젤다의전설");
        verify(redisService, never()).updateChatRoom(room);
    }

    private KurentoRoom prepareRoom() {
        KurentoRoom room = CatchMindFixture.room();
        given(redisService.getRedisDataByDataType(eq("room-test"), eq(DataType.CHATROOM), eq(KurentoRoom.class)))
                .willReturn(room);
        return room;
    }

}

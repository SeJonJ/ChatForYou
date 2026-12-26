package webChat.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import webChat.model.game.GameSettingInfo;
import webChat.model.response.game.GameResultResponse;
import webChat.service.game.CatchMindService;
import webChat.service.game.fixture.CatchMindFixture;
import webChat.exception.ChatForYouException;
import webChat.exception.ErrorCode;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class CatchMindControllerTest {

    private static final String QUOTA_ROOM = "synthetic-quota-room";
    private static final String PRIVATE_SENTINEL = "synthetic-private-provider-cause";

    static Stream<Arguments> recommendationErrors() {
        return Stream.of(
                Arguments.of(ErrorCode.GAME_AI_QUOTA_EXCEEDED, "G002", "개발자의 API 사용 한도가 소진되어 게임을 실행할 수 없습니다. 죄송합니다."),
                Arguments.of(ErrorCode.GAME_AI_RATE_LIMITED, "G003", "요청이 일시적으로 제한되어 게임을 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.")
        );
    }

    @ParameterizedTest
    @MethodSource("recommendationErrors")
    void getGameTitles_whenRecommendationLimited_returnsSafe429(ErrorCode error, String code, String message) throws Exception {
        // given
        given(catchMindService.getTitles()).willThrow(new ChatForYouException(error, new IllegalStateException(PRIVATE_SENTINEL)));

        // when
        var result = mockMvc.perform(get("/chatforyou/api/catchmind/titles").param("roomId", QUOTA_ROOM))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.message").value(message))
                .andExpect(jsonPath("$.detail").doesNotExist())
                .andExpect(jsonPath("$.cause").doesNotExist())
                .andExpect(jsonPath("$.stackTrace").doesNotExist())
                .andReturn();

        // then
        assertThat(result.getResponse().getContentAsString()).doesNotContain(PRIVATE_SENTINEL, "IllegalStateException");
    }

    @ParameterizedTest
    @MethodSource("recommendationErrors")
    void getGameSubjects_whenRecommendationLimited_returnsSafe429(ErrorCode error, String code, String message) throws Exception {
        // given
        given(catchMindService.getSubjects(eq(QUOTA_ROOM), any())).willThrow(new ChatForYouException(error, new IllegalStateException(PRIVATE_SENTINEL)));

        // when
        var result = mockMvc.perform(post("/chatforyou/api/catchmind/subjects").param("roomId", QUOTA_ROOM)
                        .contentType(MediaType.APPLICATION_JSON).content(CatchMindFixture.controllerSubjectRequest()))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.message").value(message))
                .andExpect(jsonPath("$.detail").doesNotExist())
                .andExpect(jsonPath("$.cause").doesNotExist())
                .andExpect(jsonPath("$.stackTrace").doesNotExist())
                .andReturn();

        // then
        assertThat(result.getResponse().getContentAsString()).doesNotContain(PRIVATE_SENTINEL, "IllegalStateException");
    }

    @Mock
    private CatchMindService catchMindService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new CatchMindController(catchMindService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("game_result - 라운드 동기화 필요 시 정상 DTO 응답을 반환한다")
    void gameResult_whenSyncNeeded_returnsNormalDto() throws Exception {
        when(catchMindService.getGameResult("room-1"))
                .thenReturn(GameResultResponse.syncNeeded(2));

        mockMvc.perform(get("/chatforyou/api/catchmind/game_result")
                        .param("roomId", "room-1")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("SUCCESS"))
                .andExpect(jsonPath("$.data.syncNeeded").value(true))
                .andExpect(jsonPath("$.data.currentGameRound").value(2))
                .andExpect(jsonPath("$.data.gameResult").doesNotExist());
    }

    @Test
    @DisplayName("game_result - 최종 결과 조회 시 결과 DTO를 success data 로 반환한다")
    void gameResult_whenCompleted_returnsGameResult() throws Exception {
        GameSettingInfo gameSettingInfo = new GameSettingInfo();
        gameSettingInfo.setRoomId("room-1");
        gameSettingInfo.setCurrentGameRound(3);
        gameSettingInfo.setTotalGameRound(3);

        when(catchMindService.getGameResult("room-1"))
                .thenReturn(GameResultResponse.completed(gameSettingInfo));

        mockMvc.perform(get("/chatforyou/api/catchmind/game_result")
                        .param("roomId", "room-1")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("SUCCESS"))
                .andExpect(jsonPath("$.data.syncNeeded").value(false))
                .andExpect(jsonPath("$.data.gameResult.roomId").value("room-1"))
                .andExpect(jsonPath("$.data.gameResult.currentGameRound").value(3));
    }
}

package webChat.service.game.fixture;

import webChat.model.game.GameSettingInfo;
import webChat.model.game.GameSubjects;
import webChat.model.room.KurentoRoom;

import java.util.stream.Stream;

public final class CatchMindFixture {

    public static final String PRIVATE_PROVIDER_SENTINEL = "PRIVATE_PROVIDER_RESPONSE_SENTINEL";

    private CatchMindFixture() {
    }

    public static KurentoRoom room() {
        KurentoRoom room = new KurentoRoom();
        room.setGameSettingInfo(new GameSettingInfo());
        return room;
    }

    public static GameSubjects subjectRequest() {
        return GameSubjects.builder().title("동물").build();
    }

    public static String quotaResponseWithPrivateMessage() {
        return "{\"code\":\"AI_QUOTA_EXCEEDED\",\"message\":\"PRIVATE_PROVIDER_RESPONSE_SENTINEL\"}";
    }

    public static String quotaResponse() {
        return "{\"code\":\"AI_QUOTA_EXCEEDED\"}";
    }

    public static Stream<String> unknownRateLimitResponses() {
        return Stream.of("{\"code\":\"AI_RATE_LIMITED\"}", "{\"code\":\"unknown\"}", "", "{}", "null", "[]",
                "invalid-json", "{\"code\":{\"nested\":\"AI_QUOTA_EXCEEDED\"}}", quotaResponse() + " {}");
    }

    public static String invalidResponse() {
        return "not-json";
    }

    public static String titlesResponse() {
        return "{\"titles\":[\"동물\"]}";
    }

    public static String subjectsResponse() {
        return "{\"title\":\"동물\",\"subjects\":[\"고양이\"],\"before_subjects\":[],\"difficulty\":\"medium\"}";
    }

    public static String controllerSubjectRequest() {
        return "{\"title\":\"synthetic-title\"}";
    }
}

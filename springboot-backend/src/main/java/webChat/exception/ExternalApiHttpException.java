package webChat.exception;

import lombok.Getter;

/** 외부 HTTP 실패의 상태와 공개 가능한 코드만 전달한다. */
@Getter
public class ExternalApiHttpException extends ChatForYouException {

    private final int httpStatus;
    private final String upstreamCode;

    /**
     * 본문과 헤더를 보존하지 않는 외부 HTTP 예외를 생성한다.
     * @param upstreamCode 허용된 공개 코드, 알 수 없는 경우 null
     */
    public ExternalApiHttpException(int httpStatus, String upstreamCode) {
        super(ErrorCode.EXTERNAL_API_ERROR);
        this.httpStatus = httpStatus;
        this.upstreamCode = upstreamCode;
    }
}

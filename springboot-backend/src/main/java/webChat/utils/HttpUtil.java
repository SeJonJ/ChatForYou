package webChat.utils;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import lombok.extern.slf4j.Slf4j;
import org.apache.http.HttpResponse;
import webChat.exception.ChatForYouException;
import webChat.exception.ErrorCode;
import webChat.exception.ExternalApiHttpException;
import org.apache.http.client.HttpClient;
import org.apache.http.client.methods.HttpGet;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.conn.ssl.NoopHostnameVerifier;
import org.apache.http.entity.ContentType;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.util.EntityUtils;
import org.springframework.http.HttpHeaders;
import org.springframework.web.util.UriComponentsBuilder;

import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import java.io.IOException;
import java.security.cert.X509Certificate;
import java.util.Arrays;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

@Slf4j
public class HttpUtil {

    private static HttpClient httpClient = createHttpClient();
    private static ObjectMapper objectMapper = new ObjectMapper();
    private static final ObjectReader RATE_LIMIT_BODY_READER = objectMapper.reader()
            .with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);

    // SSL 검증을 우회하는 HttpClient 생성
    private static HttpClient createHttpClient() {
        try {
            // 모든 인증서를 신뢰하는 TrustManager
            TrustManager[] trustAllCerts = new TrustManager[] {
                    new X509TrustManager() {
                        public X509Certificate[] getAcceptedIssuers() { return null; }
                        public void checkClientTrusted(X509Certificate[] certs, String authType) { }
                        public void checkServerTrusted(X509Certificate[] certs, String authType) { }
                    }
            };

            SSLContext sslContext = SSLContext.getInstance("SSL");
            sslContext.init(null, trustAllCerts, new java.security.SecureRandom());

            return HttpClients.custom()
                    .setSSLContext(sslContext)
                    .setSSLHostnameVerifier(NoopHostnameVerifier.INSTANCE)
                    .build();
        } catch (Exception e) {
            log.warn("SSL 우회 HttpClient 생성 실패, 기본 클라이언트 사용: {}", e.getMessage());
            return HttpClients.createDefault();
        }
    }

    /**
     * 응답 헤더를 포함한 GET 요청을 수행한다.
     *
     * @param url 호출 대상 URL
     * @param httpHeaders 요청 헤더
     * @param queryParams 쿼리 파라미터
     * @return 원본 HTTP 응답
     */
    public static HttpResponse getWithFullResponse(String url, HttpHeaders httpHeaders, Map<String, String> queryParams) {
        try {
            UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(url);
            if (queryParams != null) {
                for (Map.Entry<String, String> entry : queryParams.entrySet()) {
                    builder.queryParam(entry.getKey(), entry.getValue());
                }
            }

            HttpGet httpGet = new HttpGet(builder.build().toUri());
            if (httpHeaders != null) {
                httpHeaders.forEach((key, values) -> values.forEach(value -> httpGet.addHeader(key, value)));
            }

            return httpClient.execute(httpGet);
        } catch (Exception e) {
            log.error("GET full response 요청 실패: url={}", url, e);
            throw new ChatForYouException(ErrorCode.EXTERNAL_API_ERROR, "GET full response 실패: " + url, e);
        }
    }

    /**
     * GET 요청을 수행하고 응답 본문을 지정한 타입으로 변환한다.
     *
     * @param url 호출 대상 URL
     * @param httpHeaders 요청 헤더
     * @param queryParams 쿼리 파라미터
     * @param responseType 응답 변환 타입
     * @return 역직렬화된 응답 객체
     * @param <T> 응답 타입
     */
    public static <T> T get(String url, HttpHeaders httpHeaders, Map<String, String> queryParams, Class<T> responseType) {
        try {
            UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(url);
            if (queryParams != null) {
                for (Map.Entry<String, String> entry : queryParams.entrySet()) {
                    builder.queryParam(entry.getKey(), entry.getValue());
                }
            }

            HttpGet httpGet = new HttpGet(builder.build().toUri());
            if (httpHeaders != null) {
                httpHeaders.forEach((key, values) -> values.forEach(value -> httpGet.addHeader(key, value)));
            }

            HttpResponse response = httpClient.execute(httpGet);

            int statusCode = response.getStatusLine().getStatusCode();
            if (statusCode == 429) {
                throw new ExternalApiHttpException(statusCode, readRateLimitCode(response));
            }

            log.debug("GET Request URL: {}", httpGet.getURI());
            log.debug("GET Request Headers: {}", Arrays.toString(httpGet.getAllHeaders()));

            String responseBody = EntityUtils.toString(response.getEntity());

            if (statusCode >= 400) {
                log.info("GET Request failed with status code: {}", statusCode);
                log.info("Error Response Body: {}", responseBody);
                throw new ChatForYouException(ErrorCode.EXTERNAL_API_ERROR, "GET " + statusCode + ": " + responseBody);
            }

            log.debug("GET Response Body: {}", responseBody);
            return objectMapper.readValue(responseBody, responseType);
        } catch (ChatForYouException e) {
            throw e;
        } catch (Exception e) {
            log.error("GET 요청 처리 실패: url={}", url, e);
            throw new ChatForYouException(ErrorCode.EXTERNAL_API_ERROR, "GET 요청 처리 실패: " + url, e);
        }
    }

    /**
     * POST 요청을 수행하고 응답 본문을 지정한 타입으로 변환한다.
     *
     * @param url 호출 대상 URL
     * @param httpHeaders 요청 헤더
     * @param queryParams 쿼리 파라미터
     * @param body 요청 본문
     * @param responseType 응답 변환 타입
     * @return 역직렬화된 응답 객체
     * @param <T> 요청 본문 타입
     * @param <R> 응답 타입
     */
    public static <T, R> R post(String url, HttpHeaders httpHeaders, Map<String, String> queryParams, T body, Class<R> responseType) {
        try {
            UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(url);
            if (queryParams != null) {
                for (Map.Entry<String, String> entry : queryParams.entrySet()) {
                    builder.queryParam(entry.getKey(), entry.getValue());
                }
            }

            HttpPost httpPost = new HttpPost(builder.build().toUri());
            if (httpHeaders != null) {
                httpHeaders.forEach((key, values) -> values.forEach(value -> httpPost.addHeader(key, value)));
            }

            String requestBody = body instanceof String ? body.toString() : objectMapper.writeValueAsString(body);
            httpPost.setEntity(new StringEntity(requestBody, ContentType.APPLICATION_JSON));

            HttpResponse response = httpClient.execute(httpPost);

            int statusCode = response.getStatusLine().getStatusCode();
            if (statusCode == 429) {
                throw new ExternalApiHttpException(statusCode, readRateLimitCode(response));
            }

            log.debug("POST Request URL: {}", httpPost.getURI());
            log.debug("POST Request Headers: {}", Arrays.toString(httpPost.getAllHeaders()));
            log.debug("POST Request Body: {}", requestBody);

            String responseBody = EntityUtils.toString(response.getEntity());

            if (statusCode >= 400) {
                log.info("POST Request failed with status code: {}", statusCode);
                log.info("Error Response Body: {}", responseBody);
                throw new ChatForYouException(ErrorCode.EXTERNAL_API_ERROR, "POST " + statusCode + ": " + responseBody);
            }

            log.debug("POST Response Body: {}", responseBody);
            return objectMapper.readValue(responseBody, responseType);
        } catch (ChatForYouException e) {
            throw e;
        } catch (Exception e) {
            log.error("POST 요청 처리 실패: url={}", url, e);
            throw new ChatForYouException(ErrorCode.EXTERNAL_API_ERROR, "POST 요청 처리 실패: " + url, e);
        }
    }

    private static String readRateLimitCode(HttpResponse response) {
        // A 429 must not leak the provider body through detail, headers, or logs.
        if (Objects.nonNull(response.getEntity())) {
            try {
                JsonNode code = Optional.ofNullable(RATE_LIMIT_BODY_READER.readTree(EntityUtils.toString(response.getEntity())))
                        .map(body -> body.get("code"))
                        .orElse(null);
                if (Objects.nonNull(code) && code.isTextual()) {
                    String value = code.textValue();
                    if ("AI_QUOTA_EXCEEDED".equals(value) || "AI_RATE_LIMITED".equals(value)) {
                        return value;
                    }
                }
            } catch (IOException | IllegalArgumentException ignored) {
                // Missing or malformed codes remain a neutral rate-limit failure.
            }
        }
        return null;
    }
}

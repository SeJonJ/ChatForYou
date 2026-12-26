/*
* Catch Mind 게임을 구현하기 위한 js
* 1. 게임 준비(마스터) : 게임 시작 시 주제 선택 후 선택된 주제 전체 인원에게 전달
* 2. 게임 준비(참여자) : 게임 마스터가 아닌 경우 게임 준비 상태 필요
* 3. 게임 시작 : 마스터는 캔버스화면, 참여자도 캔버스화면
* 4. 캔버스 초기화 : 캔버스 초기화 및 30 초 추가, 전체에게 해당 이벤트 전달
* 5. 정답 이벤트 : 정답 맞췄을 때 캔버스 초기화 및 다른 사람에게 참여자 이벤트
* 6. 게임 종료 이벤트 : 총 N번의 게임 후 전체 게임 종료
* */

const catchMind = {
    isInit: false,
    canvas: null,
    ctx: null,
    title: '', // 선택된 대주제
    subject: '', // 선택된 주제
    nickName: '', // 게임 닉네임
    currentGameLeader: '', // 현재 라운드 진행자 닉네임
    isGameLeader: false, // 게임 진행자 여부
    isGameParticipant: false, // 게임 참여자 여부
    isGameStart: false, // 게임 시작 여부
    isGameReady: false, // 게임 준비 여부
    gameReadyUser: 0, // 게임준비를 누른 유저 수
    gameUserCount: 1, // 게임 참여자 수
    gameUserList: [], // 게임 유저 정보(리스트)
    totalGameRound: 3, // 고정값
    currentGameRound: 1,
    timerBar: null,
    timerId: null,
    drawing: false, // 그리기 상태를 추적하는 변수
    mouseInit: false,
    lastX: 0,
    lastY: 0,
    saveX: 0,
    saveY: 0,
    totalTime: 120, // 라운드 그림 시간 제한
    isTimeRemain: false, // 라운드 남은 시간
    maxClearCount: 3, // 캔버스 클리어 최대 횟수
    recognition: null, // 음성 인식 객체
    synth: null,
    wrongAnswerCount: 0, // 오답 횟수 (3회 이상 시 텍스트 입력 표시)
    isCheckingAnswer: false, // 정답 확인 중복 호출 방지
    roundResolved: false, // 현재 라운드 승리 확정 여부
    roundTransitionPending: false, // 서버 authoritative 라운드 종료 확인 대기 여부
    roundTransitionRetryTimer: null, // 라운드 종료 재시도 타이머
    roundTransitionContext: null, // 대기 중인 라운드 종료 정보
    alreadyPlayedGame: false, // 게임 이미 진행되었는지 여부
    init: function () {
        this.canvas = document.getElementById('mycanvas');
        this.ctx = this.canvas.getContext('2d');
        this.ctx.lineWidth = 3;
        this.ctx.strokeStyle = '#000';
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        if (!this.isInit) {
            if (isMobile()) {
                this.initMobileCanvasEvents();
            } else {
                this.initCanvasEvent();
            }
            this.initClickEvent();

            // SpeechRecognition 크로스 브라우저 초기화
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = SpeechRecognition ? new SpeechRecognition() : null;
            this.synth = window.speechSynthesis;

            // 게임 관련 변수 초기화
            this.gameReadyUser = 0 // 게임준비를 누른 유저 수
            this.gameUserList = [] // 게임 유저 정보(리스트)

            // 로그인한 사용자 닉네임으로 설정
            this.nickName = localStorage.getItem('nickName');

            this.isInit = true;
        }
    },
    initCanvasEvent: function () {
        let self = this;
        // 마우스 움직일 때
        self.canvas.addEventListener('mousemove', function (e) {
            if (self.drawing && self.isGameStart) {
                self.ctx.beginPath();
                self.ctx.moveTo(self.lastX, self.lastY);
                self.setMousePosition(e);
                self.ctx.lineTo(self.lastX, self.lastY);
                self.ctx.stroke();

                // console.log("x pos : ", lastX + " ::::: " + "y pos : ", lastY);

                const pos = {
                    "gameEvent": "mouseEvent",
                    "mouseX": self.lastX,
                    "mouseY": self.lastY
                }

                dataChannel.sendMessage(pos, 'gameEvent');
            }
        });

        // 마우스 누를 때
        self.canvas.addEventListener('mousedown', function (e) {
            if (self.isTimeRemain) { // 게임 시간이 남아있다면
                self.drawing = true;
                self.setMousePosition(e);
                const pos = {
                    "gameEvent": "mouseEvent",
                    "mouseInit": true
                }

                dataChannel.sendMessage(pos, 'gameEvent');
            }
        });

        // 마우스 뗄 때와 캔버스 밖으로 나갈 때
        self.canvas.addEventListener('mouseup', function () {
            self.drawing = false;
        });
        self.canvas.addEventListener('mouseout', function () {
            self.drawing = false;
        });

        $('#answerBtn').text('Tell Your Answer!');
    },
    initMobileCanvasEvents: function () {
        let self = this;

        // 터치로 그리기 시작
        self.canvas.addEventListener('touchstart', function (e) {
            e.preventDefault();  // 기본 터치 스크롤 방지
            if (self.isTimeRemain) {
                let touch = e.touches[0];
                self.setMousePosition(touch);  // 터치 위치 설정
                self.drawing = true;

                const pos = {
                    "gameEvent": "mouseEvent",
                    "mouseInit": true,
                    "mouseX": self.lastX,
                    "mouseY": self.lastY
                };
                dataChannel.sendMessage(pos, 'gameEvent');
            }
        }, { passive: false });

        // 터치로 그리기
        self.canvas.addEventListener('touchmove', function (e) {
            e.preventDefault(); // 기본 터치 스크롤 방지
            if (self.drawing && self.isGameStart) {
                let touch = e.touches[0];
                self.ctx.beginPath();
                self.ctx.moveTo(self.lastX, self.lastY);
                self.setMousePosition(touch);
                self.ctx.lineTo(self.lastX, self.lastY);
                self.ctx.stroke();

                const pos = {
                    "gameEvent": "mouseEvent",
                    "mouseX": self.lastX,
                    "mouseY": self.lastY
                };
                dataChannel.sendMessage(pos, 'gameEvent');
            }
        }, { passive: false });

        // 터치 끝
        self.canvas.addEventListener('touchend', function (e) {
            self.drawing = false;
        });

        self.canvas.addEventListener('touchcancel', function (e) {
            self.drawing = false;
        });

        $('#answerBtn').text('Type Your Answer!');
    },
    setMousePosition: function (e) {
        let rect = this.canvas.getBoundingClientRect();
        // CSS 좌표 → Canvas 내부 좌표 변환 (화면 크기 무관하게 800x600 기준)
        let scaleX = this.canvas.width / rect.width;
        let scaleY = this.canvas.height / rect.height;
        if (e.clientX) {
            this.lastX = (e.clientX - rect.left) * scaleX;
            this.lastY = (e.clientY - rect.top) * scaleY;
        } else if (e.touches) {
            this.lastX = (e.touches[0].clientX - rect.left) * scaleX;
            this.lastY = (e.touches[0].clientY - rect.top) * scaleY;
        }
    },
    canvasDrawingEvent: function (event) {

        let mouseX = event.mouseX;
        let mouseY = event.mouseY;

        if (event.mouseInit) {
            this.saveX = 0;
            this.saveY = 0;
            return;
        }

        if (this.saveX === 0 && this.saveY === 0) {
            this.saveX = mouseX;
            this.saveY = mouseY;
        }

        this.ctx.beginPath();
        this.ctx.moveTo(this.saveX, this.saveY); // 시작점 설정

        // console.log("x pos : ", this.lastX + " ::::: "+"y pos : ", this.lastY);

        this.ctx.lineTo(mouseX, mouseY); // 끝점 설정 (여기서는 시작점에서 조금 떨어진 위치로 설정)
        this.ctx.stroke(); // 선 그리기

        this.saveX = mouseX;
        this.saveY = mouseY;
    },
    initClickEvent: function () {
        let self = this;

        $('#clearCanvasBtn').off('click').on('click', function () {
            // 버튼 로딩 시작
            spinnerOpt.init();
            spinnerOpt.start(this);

            if (self.maxClearCount <= 0) {
                self.showToast("더 이상 캔버스 초기화가 불가능해요!!");
                spinnerOpt.stop();
                return;
            }

            self.clearCanvas(true);

            const clearCanvasEvent = {
                "gameEvent": "clearCanvas"
            };

            self.addTime(60);

            dataChannel.sendMessage(clearCanvasEvent, 'gameEvent');
            // 버튼 로딩 종료
            spinnerOpt.stop();
        });

        $('#subjectModal').on('shown.bs.modal', function (e) {
            if(self.alreadyPlayedGame) {
                self.showToast("이미 게임이 진행되었습니다!");
                return;
            }

            // 게임 참여 정보 세팅
            $('#maxGameCount').val(self.totalGameRound);
            // 로그인 사용자의 nickName 으로 설정
            $('#nickName_ld').val(self.nickName);
            // 닉네임 수정 불가능하도록 설정
            $('#nickName_ld').attr('disabled', true);

            if(!self.isGameParticipant) {
                self.title = '';
                self.subject = '';
                $('#readyBtn, #startBtn').prop('disabled', true);
                let $body = $('body');
                spinnerOpt.initByOption(20, 15, 4.0, 'shrink', '#ffffff', '50%', '50%');
                spinnerOpt.start($body);

                let $titleButtonContainer = $('#titleButtonContainer');
                let $subjectButtonContainer = $('#subjectButtonContainer');

                $titleButtonContainer.empty(); // 버튼 넣기 전 한번 비우기
                $subjectButtonContainer.empty();
                $titleButtonContainer.removeClass('d-none');

                let url = window.__CONFIG__.API_BASE_URL + `/catchmind/titles?roomId=${roomId}`;

                let successCallback = function (response) {
                    const { data } = response || {};
                    let titles = data.titles;
                    // 배열 순회
                    $.each(titles, function (index, title) {
                        // 버튼 생성
                        let button = $('<button>', {
                            class: 'btn btn-outline-primary title-btn',
                            text: title, // 버튼 내용으로 title 사용
                            'data-title': title, // data-title 속성 설정
                            value: title // value 속성 설정
                        });

                        // 스피너 중지
                        spinnerOpt.stop();

                        // 생성된 버튼을 컨테이너에 추가
                        $titleButtonContainer.append(button);
                    });
                };

                let errorCallback = function (data) {
                    self.handleTopicLoadError(data, true);
                    return false;
                };

                ajax(url, "GET", true, '', successCallback, errorCallback);   
            }
        });

        $('#titleButtonContainer').off('click').on('click', '.title-btn', function () {

            let $subjectButtonContainer = $('#subjectButtonContainer');
            let $titleButtonContainer = $('#titleButtonContainer');
            self.subject = '';
            $subjectButtonContainer.empty();
            $('#readyBtn, #startBtn').prop('disabled', true);
            $titleButtonContainer.addClass('d-none');
            $subjectButtonContainer.removeClass('d-none');

            spinnerOpt.init();
            spinnerOpt.start($subjectButtonContainer);

            self.title = $(this).attr('data-title');

            let url = window.__CONFIG__.API_BASE_URL +`/catchmind/subjects?roomId=${roomId}`;
            const data = {
                "title": self.title
            }

            let successCallback = function (response) {
                const { data } = response || {};
                $subjectButtonContainer.empty();
                let subjects = data.subjects;
                // 배열 순회
                $.each(subjects, function (index, subject) {
                    // 앞에 AI : 혹은 AI: 제거
                    subject = subject.replace(/AI\s*:\s*/g, "");
                    // 버튼 생성
                    let button = $('<button>', {
                        class: 'btn btn-outline-primary subject-btn',
                        text: subject, // 버튼 내용으로 subject 사용
                        'data-subject': subject, // data-subject 속성 설정
                        value: subject // value 속성 설정
                    });

                    // 스피너 중지
                    spinnerOpt.stop();

                    // 생성된 버튼을 컨테이너에 추가
                    $subjectButtonContainer.append(button);
                });
            };

            let errorCallback = function (error) {
                self.handleTopicLoadError(error, false);
            };

            ajaxToJson(url, 'POST', true, data, successCallback, errorCallback);

        });

        $('#subjectButtonContainer').off('click').on('click', '.subject-btn', function () {
            console.log('data ::: ', $(this).attr('data-subject'));

            $('.subject-btn').removeClass('active');
            $(this).addClass('active');
            // self.subject = $(this).attr('data-subject');
            let data = $(this).attr('data-subject');
            self.subject = self.replaceStr(data);
            const hasSelection = !!(self.title && self.subject);
            $('#readyBtn').prop('disabled', !hasSelection);
            $('#startBtn').prop('disabled', !self.canStartGame());
        });

        // game ready btn
        $('#readyBtn').off('click').on('click', function () {
            if (self.isGameParticipant) {
                // 참여자: title은 DataChannel로 수신됨, subject는 서버만 알고 있음
                if (!self.title) {
                    self.showToast("게임 정보를 수신하지 못했습니다. 잠시 후 다시 시도해주세요.");
                    return;
                }
            } else {
                // 리더: title + subject 모두 선택 필수
                if (!self.title || !self.subject) {
                    self.showToast("게임 주제를 선정 후 시작하실 수 있습니다!");
                    return;
                }
            }
            self.setGameUser(); // 게임 참여 가능 인원 세팅
            if (!self.isGameParticipant && !self.isGameReady && !self.isGameStart) {
                self.isGameLeader = true;
                self.isGameReady = true;
            }

            if (self.isGameLeader) {

                let $nickName = $('#nickName_ld').val();
                if (!$nickName) {
                    self.showToast("게임 닉네임은 필수값입니다!");
                    return;
                }

                self.nickName = $nickName;
                // self.addGameParticipant();
                // dataChannel.sendMessage("addParticipant", "gameEvent");
                const newGame = {
                    "gameEvent": "newGame",
                    "newTitle": self.title
                }
                dataChannel.sendMessage(newGame, 'gameEvent');

                self.addGameReady('self');

                const addReadyUser = {
                    "gameEvent": "addReadyUser",
                    "gameUser": self.nickName,
                    "nickName": self.nickName
                }
                dataChannel.sendMessage(addReadyUser, 'gameEvent');
                self.sendGameRequest();
                self.gameReadyToast('leader');

                $('#readyBtn').hide();
                $('#exitBtn').hide();
                $('#startBtn').removeAttr('hidden');

            } else if (self.isGameParticipant) {
                self.addGameReady('self');
                const addReadyUser = {
                    "gameEvent": "addReadyUser",
                    "gameUser": userId,
                    "nickName": self.nickName
                }
                dataChannel.sendMessage(addReadyUser, 'gameEvent');

                // 'GAME READY' 버튼 숨기기
                $("#readyBtn").hide();
                // 로딩 인디케이터 표시
                $("#loadingIndicator").show();
            }

        });

        // '예' 버튼 클릭 이벤트 핸들러
        $('#acceptGameRequest').off('click').on('click', function () {
            // 게임 참여 수락 처리 로직
            self.isGameParticipant = true;
            // 게임 참여 가능한 총 인원 세팅(현재 방 인원과 동일)
            self.setGameUser();
            // dataChannel.sendMessage("addParticipant", "gameEvent");

            // 게임 방법 & 팁 탭을 기본적으로 표시
            $('#gameSubject').removeClass('show active'); // 주제 선택 탭 내용 숨김
            $('#gameTip').addClass('show active');

            $('#gameSubject-tab').hide(); // 주제 선택 탭 숨김
            $('#gameTip-tab').tab('show'); // 게임 방법 & 팁 탭을 활성화

            $('#gameRequestModal').modal('hide');
            $('#subjectModal').modal('show');

            $('#readyBtn').prop('disabled', false);
            $('#exitBtn').hide();

        });

        $('#rejectGameRequest').off('click').on('click', function () {
            const rejectGame = {
                "gameEvent": "rejectGame"
            }
            dataChannel.sendMessage(rejectGame, 'gameEvent');
        });

        // game start btn
        $('#startBtn').off('click').on('click', function () {
            if(self.gameReadyUser === 1 ) {
                self.showToast("혼자서는 게임 진행이 불가능해요!");
                return;
            }
            if (self.isGameParticipant) {
                if (!self.title) {
                    self.showToast("게임 정보를 수신하지 못했습니다. 잠시 후 다시 시도해주세요.");
                    return;
                }
            } else {
                if (!self.title || !self.subject) {
                    self.showToast("게임 주제를 선정 후 시작하실 수 있습니다!");
                    return;
                }
            }


            $('#subjectModal').modal('hide');
            $('#answerBtn').attr('disabled', true);

            // 매 라운드 서버로 게임 정보 전달
            let url = window.__CONFIG__.API_BASE_URL + '/catchmind/game_setting';
            let data = {
                "roomId": roomId,
                "currentGameRound": self.currentGameRound,
                "currentGameSubject": self.subject,
                "currentGameLeader": self.nickName
            };

            // 1라운드에만 gameUserList, totalGameRound 포함
            if (self.currentGameRound === 1) {
                data.gameUserList = self.gameUserList;
                data.totalGameRound = self.totalGameRound;
            }

            ajaxToJson(url, 'POST', true, data, function(resp) {
                // 성공 시에만 게임 시작
                self.resetRoundResolutionState();
                self.currentGameLeader = self.nickName;
                self.isGameStart = true;
                self.isGameLeader = true;
                self.isTimeRemain = true;

                // 라운드 표시
                $('#roundIndicator').text(self.currentGameRound + '/' + self.totalGameRound).show();

                // 캔버스 초기화 기회 표시
                $('#maxClearCount').text("캔버스 초기화 기회 : " + self.maxClearCount);
                self.showRoundSubject();

                if (self.currentGameRound > 1) {
                    const newRoundSetting = {
                        'gameEvent': 'newRoundSetting',
                        'title': self.title
                    }
                    dataChannel.sendMessage(newRoundSetting, 'gameEvent');
                }

                dataChannel.sendMessage({gameEvent: 'gameStart'}, 'gameEvent');

                $('#catchMindCanvas').modal('show');
                $('#clearCanvasBtn').show();

                self.startTimer();
            }, function(err) {
                self.showToast('게임 설정에 실패했습니다. 다시 시도해주세요.');
            });

        });

        $('#answerBtn').off('click').on('click', function () {
            if (isMobile()) {
                self.mobileAnswerEvent();
            } else {
                self.answerEvent();
            }
        });

        // 텍스트 입력으로 정답 제출 (Enter 키) — 한글 IME 중복 방지
        $('#quickAnswerInput').off('keydown').on('keydown', function (e) {
            if (e.isComposing) return;
            if (e.key === 'Enter') {
                e.preventDefault();
                let answer = self.replaceStr($(this).val());
                if (!answer) return;
                console.log('[CatchMind] 텍스트 입력 정답:', answer);
                self.checkAnswer([answer]);
                $(this).val('');
            }
        });

        if (isMobile()) {
            $('#submitAnswer').off('click').on('click', function() {
                let $userAnswer = $('#userAnswer');
                let answer = self.replaceStr($userAnswer.val());
                if (!answer) return;
                console.log("사용자가 입력한 정답:", answer);
                self.checkAnswer([answer]);

                $userAnswer.val('');
                $('#answerInputModal').modal('hide');
            });
        }

    },
    answerEvent : function(){
        let self = this;
        // 자막 음성인식과 충돌 방지 — 게임 음성인식 전에 자막 정지
        let subtitleWasActive = (typeof stopSpeechRecognition === 'function') && stopSpeechRecognition();
        let subtitleStatusBeforeRestore = null;

        if (!self.recognition) {
            $('#quickAnswerContainer').show();
            $('#answerBtn').hide();
            self.showToast('음성인식을 지원하지 않는 브라우저입니다. 텍스트로 입력해주세요.');
            return;
        }
        $('#answerBtn').attr('disabled', true);
        self.showToast("이제 정답을 외쳐주세요!");

        self.recognition.lang = 'ko-KR';
        self.recognition.interimResults = true;
        self.recognition.continuous = false;
        self.recognition.maxAlternatives = 5;

        // 음성인식 상태 플래그
        let collectedAlternatives = [];
        let hasError = false;
        let isTimedOut = false;
        let shouldOpenQuickAnswerImmediately = false;

        try {
            self.recognition.start();
        } catch (e) {
            console.warn('SpeechRecognition already started:', e.message);
            $('#answerBtn').attr('disabled', false);
            return;
        }

        // 5초 타임아웃 — 음성 미감지 시 인식 종료
        let recognitionTimeout = setTimeout(function() {
            isTimedOut = true;
            try { self.recognition.abort(); } catch (e) { /* ignore */ }
            self.showToast("음성을 감지하지 못했습니다. 음성 인식을 종료합니다.");
        }, 5000);

        // 8초 안전장치 — onend 미발생 시 강제 복구
        let safetyTimeout = setTimeout(function() {
            console.warn('[CatchMind] 음성인식 안전장치 타임아웃 — 강제 복구');
            try { self.recognition.abort(); } catch (e) { /* ignore */ }
            $('#answerBtn').attr('disabled', false);
            self.wrongAnswerCount++;
            self.showQuickAnswerIfNeeded();
            self.showToast("음성 인식이 응답하지 않습니다. 텍스트로 입력해주세요.");
        }, 8000);

        // onresult: 결과 수집만, checkAnswer 호출 안함
        self.recognition.onresult = function (event) {
            clearTimeout(recognitionTimeout);

            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }

            if (finalTranscript.trim()) {
                finalTranscript = finalTranscript
                    .replaceAll(' ', '')
                    .replaceAll(/[^\w가-힣]/g, '')
                    .toLowerCase();

                console.log('인식된 텍스트:', finalTranscript);

                // 대안 결과 수집
                for (let i = 0; i < Math.min(event.results[event.results.length - 1].length, 3); i++) {
                    let altText = event.results[event.results.length - 1][i].transcript
                        .replaceAll(' ', '')
                        .replaceAll(/[^\w가-힣]/g, '')
                        .toLowerCase();
                    if (altText && !collectedAlternatives.includes(altText)) {
                        collectedAlternatives.push(altText);
                    }
                }

                console.log('대안 결과들:', collectedAlternatives);
                try { self.recognition.abort(); } catch (e) { /* ignore */ }
            }
        };

        // onerror: 에러 메시지만 표시, 카운트/버튼 관리는 onend에서
        self.recognition.onerror = function(event) {
            clearTimeout(recognitionTimeout);
            hasError = true;

            console.log('음성 인식 에러:', event.error);
            subtitleStatusBeforeRestore = (typeof getSpeechRecognitionStatus === 'function')
                ? getSpeechRecognitionStatus()
                : null;

            let errorMessage = '';
            switch(event.error) {
                case 'no-speech':
                    errorMessage = '음성이 감지되지 않았습니다. 다시 시도해주세요.';
                    break;
                case 'audio-capture':
                    errorMessage = '마이크에 접근할 수 없습니다. 마이크 권한을 확인해주세요.';
                    break;
                case 'not-allowed':
                    errorMessage = '마이크 사용 권한이 거부되었습니다.';
                    break;
                case 'network':
                    if (typeof isElectron === 'function' && isElectron()) {
                        shouldOpenQuickAnswerImmediately = true;
                        errorMessage = 'Electron 환경에서 음성 인식이 불안정합니다. 텍스트로 바로 입력해주세요.';
                    } else {
                        errorMessage = '네트워크 오류가 발생했습니다.';
                    }
                    break;
                default:
                    errorMessage = '음성 인식 중 오류가 발생했습니다.';
            }
            self.showToast(errorMessage);
        };

        // onend: recognition 완전 종료 후 1회만 실행 (버튼/카운트 단일 관리)
        self.recognition.onend = function () {
            clearTimeout(recognitionTimeout);
            clearTimeout(safetyTimeout);

            // 자막 음성인식 복원
            if (!subtitleStatusBeforeRestore && typeof getSpeechRecognitionStatus === 'function') {
                subtitleStatusBeforeRestore = getSpeechRecognitionStatus();
            }
            if (
                subtitleWasActive &&
                typeof startSpeechRecognition === 'function' &&
                (!subtitleStatusBeforeRestore || (!subtitleStatusBeforeRestore.isElectronBlocked && subtitleStatusBeforeRestore.canManualRetry !== false))
            ) {
                startSpeechRecognition();
            }

            if (!hasError && !isTimedOut && collectedAlternatives.length > 0) {
                // 정상 인식 완료 → 서버 전송 (버튼은 checkAnswer 콜백에서 관리)
                self.checkAnswer(collectedAlternatives);
            } else {
                // 음성 감지 실패 (에러/타임아웃/무음)
                $('#answerBtn').attr('disabled', false);
                if (shouldOpenQuickAnswerImmediately) {
                    self.showQuickAnswerInput();
                } else {
                    self.wrongAnswerCount++;
                    self.showQuickAnswerIfNeeded();
                }
            }
        };
    },
    mobileAnswerEvent : function(){
        // 모달을 띄우는 코드
        $('#answerInputModal').modal('show');
    },
    gameReadyToast: function (type) {
        let text = "게임에 참여하셨습니다. 게임 규칙을 숙지한 후 ready 를 클릭해주세요.";

        if (type === 'leader') {
            text = "게임에 참여하셨습니다. 모든 유저가 준비를 마치면 start 버튼을 눌러주세요.";
        }

        this.showToast(text);
    },
    sendGameRequest: function () {
        const gameRequest = {
            "gameEvent": "gameRequest"
        }
        dataChannel.sendMessage(gameRequest, 'gameEvent');
    },
    addGameReady: function (type, userName, nickName) {
        this.gameReadyUser += 1;
        if (type === 'self') {
            let gameUser = {
                "roomId": roomId,
                "userId": this.nickName,
                "nickName": this.nickName
            }
            this.gameUserList.push(gameUser);
        } else {
            let gameUser = {
                "roomId": roomId,
                "userId": userName,
                "nickName": nickName
            }
            this.gameUserList.push(gameUser);
        }

        if (!this.isGameLeader) {
            $('#loadingUser').text('다른 참여자를 기다리는 중입니다. : ' + this.gameReadyUser + "/" + this.gameUserCount);
        } else {
            this.updateGameStartControls();
        }
    },
    rejectGame: function () {
        // 게임 참여자 수 감소
        this.gameUserCount -= 1;
        if(this.gameUserCount === 1 && this.isGameLeader) {
            this.showToast('다른 게임 참여자가 없어 게임을 시작할 수 없습니다.');
            $('#subjectModal').modal('hide');

            // 게임 상태 초기화 (재요청 가능하도록)
            this.isGameLeader = false;
            this.isGameReady = false;
            this.gameReadyUser = 0;
            this.gameUserList = [];
            this.title = '';
            this.subject = '';

            // UI 초기화 (readyBtn 복원, startBtn 숨김)
            $('#readyBtn').show().prop('disabled', true);
            $('#exitBtn').show();
            $('#startBtn').hide().prop('disabled', true);
            $('#readyUser').text('');
            $('#titleButtonContainer').empty();
            $('#subjectButtonContainer').empty();
            return;
        }
        
        if (this.isGameLeader) {
            this.updateGameStartControls();
        } else {
            $('#loadingUser').text(this.gameReadyUser + "/" + this.gameUserCount);
        }
    },
    isAllUserReady: function () {
        return this.gameReadyUser === this.gameUserCount;
    },
    canStartGame: function () {
        return Boolean(this.title && this.subject && this.gameReadyUser >= 2 && this.isAllUserReady());
    },
    updateGameStartControls: function () {
        const canStart = this.canStartGame();
        $('#startBtn').prop('disabled', !canStart);
        $('#readyUser').text(canStart
            ? '모든 유저가 준비를 완료했습니다. 게임을 시작해주세요!'
            : this.gameReadyUser + "/" + this.gameUserCount);
    },
    participantGameStartEvent: function () { // 참여자의 게임 시작 이벤트
        this.resetRoundResolutionState();
        this.isGameStart = true;
        $('#subjectModal').modal('hide');
        $('#catchMindCanvas').modal('show');

        this.showRoundSubject();

        $('#clearCanvasBtn').hide();
        $('#answerBtn').attr('disabled', false);
    },
    checkAnswer: function (answers) {
        let self = this;
        if (!answers || answers.length === 0) return;
        if (self.roundTransitionPending) return;
        if (self.roundResolved || !self.isGameStart) return;
        if (self.isCheckingAnswer) return;
        self.isCheckingAnswer = true;
        const requestRound = self.currentGameRound;

        let requestData = {
            "roomId": roomId,
            "userId": self.nickName,
            "answers": answers
        };

        let successCallback = function (response) {
            self.isCheckingAnswer = false;
            if (!self.isSameRound(requestRound)) {
                return;
            }
            const { data } = response || {};

            if (data.isCorrect) {
                // 정답 처리
                let nickName = data.catchMindUser.nickName;
                if (nickName !== self.nickName) {
                    self.handleNewWinnerEvent(nickName, nickName === self.currentGameLeader, requestRound);
                    return;
                }
                if (!self.resolveRound(nickName)) {
                    $('#answerBtn').attr('disabled', true);
                    return;
                }
                let gameWinner = {
                    "gameEvent": "newWinner",
                    "winner": nickName,
                    "round": requestRound
                };
                dataChannel.sendMessage(gameWinner, 'gameEvent');
                $('#answerBtn').attr('disabled', true);
                self.speakWinner(nickName);
                self.resetGameRound(nickName);
            } else {
                // 오답 처리 — 초성 힌트 표시
                self.showAnswerFeedback(data.hint);
                $('#answerBtn').attr('disabled', false);
            }
        };

        let errorCallback = function (error) {
            self.isCheckingAnswer = false;
            if (!self.isSameRound(requestRound)) {
                return;
            }
            console.log('check_answer error:', error.responseText);
            $('#answerBtn').attr('disabled', false);
        };

        ajaxToJson(window.__CONFIG__.API_BASE_URL + '/catchmind/check_answer',
                   'POST', true, requestData, successCallback, errorCallback);
    },
    speakWinner: function (winnerName, isTimeout) {

        if (winnerName !== '') {
            const speakText = isTimeout
                ? "누구도 정답을 맞추지 못해 " + winnerName + "님이 승리했습니다"
                : winnerName + "님이 정답을 맞췄습니다";

            this.showToast(speakText);

            // SpeechSynthesisUtterance 객체 생성
            const utterThis = new SpeechSynthesisUtterance(speakText);

            // 음성이 끝났을 때 실행할 콜백 함수
            utterThis.onend = function (event) {
                console.log('음성 합성이 끝났습니다.');
            };

            // 오류가 발생했을 때 실행할 콜백 함수
            utterThis.onerror = function (event) {
                console.error('음성 합성 중 오류가 발생했습니다.');
            };

            // 한국어 음성 우선, 없으면 브라우저 기본 음성 사용
            const voices = this.synth.getVoices();
            utterThis.voice = voices.find(function(v) { return v.lang.startsWith('ko'); }) || voices[0] || null;

            // 음성 속도와 피치 설정 (선택 사항)
            utterThis.pitch = 1; // 기본값은 1
            utterThis.rate = 1; // 기본값은 1

            // 음성 합성 시작
            this.synth.speak(utterThis);
        }
    },
    showRoundSubject: function (resetFlag) {
        let text = '';
        if (resetFlag) {
            $('#roundSubject').text(text);
        } else {
            if (this.isGameLeader) {
                text = '정답 : ' + this.subject;
            } else {
                text = '주제 : ' + this.title;
            }
            $('#roundSubject').text(text);
        }
    },
    // leftGameParticipants: function () {
    //     this.gameUserCount -= 1;
    // },
    // addGameParticipants : function(){
    //     this.gameUserCount +=1;
    // },
    setGameUser: function () {
        this.gameUserCount = Object.keys(participants).length;
    },
    clearCanvas: function (isManualClear) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 라운드 리셋 시 캔버스만 초기화 (토스트/카운트 변경 없음)
        if (!isManualClear) return;

        this.maxClearCount -= 1;
        if (this.isGameParticipant) {
            if (this.maxClearCount === 0) {
                $('#maxClearCount').text("진행자가 초기화 기회를 모두 소진했습니다");
                this.showToast("진행자가 초기화 기회를 모두 소진했습니다!");
            } else {
                $('#maxClearCount').text("진행자의 캔버스 초기화 기회 : " + this.maxClearCount);
                this.showToast("진행자가 캔버스를 초기화 했습니다!");
            }
        } else if (this.isGameLeader) {
            if (this.maxClearCount === 0) {
                $('#clearCanvasBtn').prop('disabled', true);
                $('#maxClearCount').text("이제 캔버스 초기화는 할 수 없어요!!");
            } else {
                $('#maxClearCount').text("캔버스 초기화 기회 : " + this.maxClearCount);
            }
        }
    },
    /**
     * 주제 조회 실패의 선택 상태를 정리하고 안전한 안내를 표시한다.
     * @param {object} error AJAX 오류. 서버 문자열은 표시하거나 기록하지 않는다.
     * @param {boolean} isTitleRequest 제목 실패면 이전 제목 버튼도 제거한다.
     */
    handleTopicLoadError: function (error, isTitleRequest) {
        spinnerOpt.stop();
        this.title = '';
        this.subject = '';
        $('.title-btn, .subject-btn').removeClass('active');
        $('#subjectButtonContainer').empty().addClass('d-none');
        const $titleButtonContainer = $('#titleButtonContainer');
        $titleButtonContainer.removeClass('d-none');
        if (isTitleRequest) $titleButtonContainer.empty();
        $('#readyBtn, #startBtn').prop('disabled', true);

        if (error?.status === 429) {
            // 이전 라운드가 숨긴 닫기 버튼을 복구해 주제 선택을 다시 시도할 수 있게 한다.
            if (!this.isGameParticipant && !this.isGameStart) {
                $('#exitBtn').show();
            }
            if (error.responseJSON?.code === 'G002') {
                this.showToast('개발자의 API 사용 한도가 소진되어 게임을 실행할 수 없습니다. 죄송합니다.', 6000);
            } else {
                this.showToast('요청이 일시적으로 제한되어 게임을 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.');
            }
        } else if (isTitleRequest) {
            this.preventGameEvent();
            const message = error?.responseJSON?.code === 'G001'
                ? '이미 게임을 플레이하셨기에 더 이상 게임을 실행할 수 없습니다.'
                : '게임 제목을 불러오지 못했습니다.';
            this.showToast(message);
        }
    },
    showToast: function (text, duration = 3000) {
        Toastify({
            text: text,
            duration: duration,
            // destination: "",
            newWindow: true,
            close: true,
            gravity: "top", // `top` or `bottom`
            position: "center", // `left`, `center` or `right`
            stopOnFocus: true, // Prevents dismissing of toast on hover
            style: {
                background: "linear-gradient(to right, #00b09b, #96c93d)",
            },
        }).showToast();
    },
    /**
     * 오답 시 초성 힌트 피드백 토스트
     */
    showAnswerFeedback: function (hint) {
        this.wrongAnswerCount++;
        let text;
        if (hint && hint.hintChosung) {
            text = '힌트: ' + hint.hintChosung + ' (' + hint.totalChosung + '개 중 ' + hint.matchedChosung + '개 일치!)';
            // 캔버스 모달 내 고정 영역에 표시
            $('#chosungHint').text(text).show();
        } else {
            text = '정답이 아니에요';
        }
        this.showToast(text);
        this.showQuickAnswerIfNeeded();
    },
    // 3회 이상 오답 시 텍스트 입력 표시
    showQuickAnswerIfNeeded: function () {
        if (this.wrongAnswerCount >= 3 && !isMobile()) {
            this.showQuickAnswerInput();
        }
    },
    showQuickAnswerInput: function () {
        if (!isMobile()) {
            $('#quickAnswerContainer').show();
            $('#answerBtn').hide();
        }
    },
    resetRoundResolutionState: function () {
        this.roundResolved = false;
        this.isCheckingAnswer = false;
        this.timeLeft = this.totalTime;
        this.leaveRoundTransitionPending();
    },
    isSameRound: function (round) {
        return parseInt(round, 10) === this.currentGameRound;
    },
    enterRoundTransitionPending: function (type, round, extraContext) {
        if (round !== undefined && round !== null && !this.isSameRound(round)) {
            return;
        }

        this.roundTransitionPending = true;
        this.roundTransitionContext = $.extend({
            type: type,
            round: round
        }, extraContext);
        this.isCheckingAnswer = false;
        this.drawing = false;
        $('#answerBtn').attr('disabled', true);
        $('#quickAnswerInput').prop('disabled', true);
        $('#clearCanvasBtn').prop('disabled', true);
    },
    leaveRoundTransitionPending: function () {
        clearTimeout(this.roundTransitionRetryTimer);
        this.roundTransitionRetryTimer = null;
        this.roundTransitionPending = false;
        this.roundTransitionContext = null;
        $('#quickAnswerInput').prop('disabled', false);
        if (this.isGameStart && !this.roundResolved) {
            $('#answerBtn').attr('disabled', false);
            if (this.isGameLeader && this.maxClearCount > 0) {
                $('#clearCanvasBtn').prop('disabled', false);
            }
        }
    },
    scheduleRoundTransitionRetry: function (callback, delay) {
        clearTimeout(this.roundTransitionRetryTimer);
        this.roundTransitionRetryTimer = setTimeout(callback, delay);
    },
    getWinnerInfoFromGameResult: function (result) {
        const winnerId = result?.currentRoundWinnerId;
        return {
            winnerId: winnerId,
            winnerNickName: this.findGameUserNickName(winnerId),
            isTimeout: !!winnerId && winnerId === result?.currentGameLeader
        };
    },
    resolveRound: function (winner) {
        if (this.roundResolved) {
            return false;
        }

        this.roundResolved = true;
        this.isGameStart = false;
        this.isTimeRemain = false;
        this.isCheckingAnswer = false;
        this.drawing = false;
        clearInterval(this.timerId);
        this.resetTimer();
        return true;
    },
    handleNewWinnerEvent: function (winner, isTimeout, round) {
        if (round !== undefined && round !== null && !this.isSameRound(round)) {
            return;
        }

        if (!this.resolveRound(winner)) {
            return;
        }

        this.speakWinner(winner, isTimeout);
        this.resetGameRound(winner);
    },
    /**
     * 한 라운드를 종료하고 다음 라운드 또는 최종 결과 화면으로 흐름을 전환한다.
     * @param {string} winner
     */
    resetGameRound: function (winner) {
        let self = this;
        self.resolveRound(winner);
        self.leaveRoundTransitionPending();
        // 텍스트 입력 숨김 + 오답 카운트 초기화 + 초성 힌트 초기화
        $('#quickAnswerContainer').hide();
        $('#answerBtn').show();
        $('#quickAnswerInput').val('');
        $('#chosungHint').hide().text('');
        self.wrongAnswerCount = 0;
        self.isCheckingAnswer = false;
        // 캔버스 초기화
        self.clearCanvas();
        // 최종 결과 조회가 필요 없는 경우 공통 라운드 초기화는 여기서 처리한다.
        const finishResetGameRound = function (targetRound) {
            self.isGameReady = false;
            self.title = '';
            self.subject = '';
            self.showRoundSubject(true);

            self.maxClearCount = 3;

            $('#progress-container').empty();

            if (winner === self.nickName) {
                self.isGameLeader = true;
                self.isGameParticipant = false;
                self.currentGameLeader = self.nickName;

                $('#gameSubject').addClass('show active');
                $('#gameTip').removeClass('show active');

                $('#gameSubject-tab').show();
                $('#gameSubject-tab').tab('show');

                $('#nickName_ld').val(self.nickName);
                $('#nickName_ld').attr('disabled', true);

                $('#startBtn').removeAttr('hidden');
                $('#maxClearCount').text("캔버스 초기화 기회 : " + self.maxClearCount);

                $("#loadingIndicator").hide();
                $('#startBtn').show();
            } else {
                self.isGameLeader = false;
                self.isGameParticipant = true;
                self.currentGameLeader = winner;

                $('#gameSubject-tab').hide();
                $('#gameTip-tab').tab('show');
                $('#gameSubject').removeClass('show active');
                $('#gameTip').addClass('show active');

                $('#startBtn').hide();
                $('#readyUser').hide();
                $('#maxClearCount').text("진행자의 캔버스 초기화 기회 : " + self.maxClearCount);

                $("#loadingIndicator").show();
                $('#loadingUser').removeAttr('hidden');
                $('#loadingUser').text('승리자의 주제 선택을 기다리는 중...!! : ' + self.gameReadyUser + "/" + self.gameUserCount);
            }

            if (targetRound !== undefined && targetRound !== null) {
                self.currentGameRound = parseInt(targetRound, 10);
            } else {
                self.currentGameRound += 1;
            }
            $('#roundIndicator').text(self.currentGameRound + '/' + self.totalGameRound).show();
            $('#subjectModal').modal('show');
        };

        // 마지막 라운드에서는 서버 기준 최종 순위를 먼저 동기화한 뒤 다음 화면을 연다.
        if (self.currentGameRound === self.totalGameRound) {
            self.enterRoundTransitionPending('gameResult', self.currentGameRound, {
                winner: winner,
                retryCount: 0
            });
            self.requestGameResultWithRetry(self.currentGameRound, finishResetGameRound);
            return;
        }

        $('#catchMindCanvas').modal('hide');
        finishResetGameRound();
    },
    newRoundSubject: function (data) {
        this.title = data.title;
    },
    requestGameResultWithRetry: function (resultRound, syncCallback) {
        let self = this;
        let url = window.__CONFIG__.API_BASE_URL + `/catchmind/game_result?roomId=${roomId}`;

        ajaxToJsonPromise(url, 'GET')
            .then(function (response) {
                const result = response?.data;
                if (!self.isSameRound(resultRound) || !self.roundTransitionPending) {
                    return;
                }

                if (result?.syncNeeded) {
                    const retryCount = (self.roundTransitionContext?.retryCount || 0) + 1;
                    if (self.roundTransitionContext) {
                        self.roundTransitionContext.retryCount = retryCount;
                    }

                    if (retryCount === 1) {
                        self.showToast('최종 결과를 다시 불러오는 중입니다.');
                    }
                    self.scheduleRoundTransitionRetry(function () {
                        self.requestGameResultWithRetry(resultRound, syncCallback);
                    }, Math.min(2000 * retryCount, 5000));
                    return;
                }

                self.leaveRoundTransitionPending();
                $('#catchMindCanvas').modal('hide');
                self.displayGameResults(result?.gameResult);
            })
            .catch(function (error) {
                if (!self.isSameRound(resultRound) || !self.roundTransitionPending) {
                    return;
                }

                const retryCount = (self.roundTransitionContext?.retryCount || 0) + 1;
                if (self.roundTransitionContext) {
                    self.roundTransitionContext.retryCount = retryCount;
                }

                console.error('[CatchMind] game_result 조회 실패:', error);
                if (retryCount === 1) {
                    self.showToast(getApiErrorMessage(error?.responseJSON, '최종 게임 결과를 확인하는 중입니다. 잠시 후 다시 시도합니다.'));
                }
                self.scheduleRoundTransitionRetry(function () {
                    self.requestGameResultWithRetry(resultRound, syncCallback);
                }, Math.min(2000 * retryCount, 5000));
            });
    },
    recoverRoundTransition: function (timerRound, retryCount) {
        let self = this;
        let url = window.__CONFIG__.API_BASE_URL + `/catchmind/game_result?roomId=${roomId}`;

        ajaxToJsonPromise(url, 'GET')
            .then(function (response) {
                const result = response?.data;
                if (!self.isSameRound(timerRound) || !self.roundTransitionPending) {
                    return;
                }

                if (result?.gameCompleted && result?.gameResult) {
                    const winnerInfo = self.getWinnerInfoFromGameResult(result);
                    self.leaveRoundTransitionPending();
                    if (!self.resolveRound(winnerInfo.winnerNickName)) {
                        return;
                    }
                    $('#catchMindCanvas').modal('hide');
                    if (winnerInfo.winnerNickName) {
                        self.speakWinner(winnerInfo.winnerNickName, winnerInfo.isTimeout);
                    }
                    self.displayGameResults(result.gameResult);
                    return;
                }

                if (result?.syncNeeded && result?.currentRoundWinnerId) {
                    const winnerInfo = self.getWinnerInfoFromGameResult(result);
                    self.leaveRoundTransitionPending();
                    self.handleNewWinnerEvent(winnerInfo.winnerNickName, winnerInfo.isTimeout, timerRound);
                    return;
                }

                const nextRetryCount = retryCount + 1;
                if (nextRetryCount === 1) {
                    self.showToast('서버 상태를 다시 확인하고 있습니다.');
                }

                self.scheduleRoundTransitionRetry(function () {
                    self.requestTimeoutWinner(timerRound, nextRetryCount);
                }, Math.min(1500 * nextRetryCount, 5000));
            })
            .catch(function (error) {
                if (!self.isSameRound(timerRound) || !self.roundTransitionPending) {
                    return;
                }

                const nextRetryCount = retryCount + 1;
                console.error('[CatchMind] 라운드 종료 상태 재동기화 실패:', error);
                if (nextRetryCount === 1) {
                    self.showToast(getApiErrorMessage(error?.responseJSON, '서버 상태를 다시 확인하고 있습니다.'));
                }
                self.scheduleRoundTransitionRetry(function () {
                    self.recoverRoundTransition(timerRound, nextRetryCount);
                }, Math.min(2000 * nextRetryCount, 5000));
            });
    },
    requestTimeoutWinner: function (timerRound, retryCount) {
        let self = this;
        const timeoutData = {
            gameStatus: "TIMEOUT",
            roomId: roomId,
            userId: self.nickName
        };

        ajaxToJson(window.__CONFIG__.API_BASE_URL + '/catchmind/update_game_status', 'POST', true, timeoutData, function(response) {
            const { data } = response || {};
            if (!self.isSameRound(timerRound) || self.roundResolved || !self.isGameStart) {
                return;
            }
            if (data.nickName !== self.nickName) {
                self.handleNewWinnerEvent(data.nickName, false, timerRound);
                return;
            }
            if (!self.resolveRound(data.nickName)) {
                return;
            }
            let gameWinner = { "gameEvent": "newWinner", "winner": data.nickName, "timeout": true, "round": timerRound };
            dataChannel.sendMessage(gameWinner, 'gameEvent');
            self.speakWinner(data.nickName, true);
            self.resetGameRound(data.nickName);
        }, function(error) {
            if (!self.isSameRound(timerRound) || self.roundResolved || !self.isGameStart) {
                return;
            }

            const nextRetryCount = (retryCount || 0) + 1;
            if (self.roundTransitionContext) {
                self.roundTransitionContext.retryCount = nextRetryCount;
            }

            console.error('[CatchMind] update_game_status timeout 처리 실패:', error);
            if (nextRetryCount === 1) {
                self.showToast(getApiErrorMessage(error?.responseJSON, '라운드 종료 상태를 확인하는 중입니다. 잠시 후 다시 시도합니다.'));
            }

            if (nextRetryCount > self.maxRoundRecoveryAttempts) {
                self.recoverRoundTransition(timerRound, 0);
                return;
            }

            self.scheduleRoundTransitionRetry(function () {
                self.requestTimeoutWinner(timerRound, nextRetryCount);
            }, Math.min(1500 * nextRetryCount, 5000));
        });
    },
    /**
     * 타이머 시작
     */
    startTimer: function () {
        let self = this;
        let totalTime = self.totalTime;
        const timerRound = self.currentGameRound;
        if (self.roundResolved || !self.isGameStart) {
            self.resetTimer();
            return;
        }
        if (!self.timeLeft || self.timeLeft <= 0) {
            self.timeLeft = self.totalTime;
        }
        // ProgressBar.js를 사용한 타이머 표시 업데이트
        self.timerBar = new ProgressBar.Line('#progress-container', {
            strokeWidth: 2,
            color: '#FFEA82',
            trailColor: '#eee',
            trailWidth: 1,
            easing: 'easeInOut',
            duration: 1000, // 각 갱신에 걸리는 시간을 1초로 설정하여 더 자연스러운 전환을 만듭니다.
            svgStyle: null,
            // from: {color: '#0408f8'}, // 시작 색상
            // to: {color: '#5153c4'}, // 종료 색상
            step: function (state, bar, attachment) {
                // 남은 시간에 따라 색상을 동적으로 계산
                let progress = (totalTime - self.timeLeft) / totalTime;
                let red = Math.round(4 + progress * (248 - 4)); // 4에서 248로 변화
                let green = Math.round(8 + progress * (4 - 8)); // 8에서 4로 변화
                let blue = Math.round(248 + progress * (4 - 248)); // 248에서 4로 변화

                let color = `rgb(${red}, ${green}, ${blue})`;
                bar.path.setAttribute('stroke', color);
            }
        });

        self.timerId = setInterval(function () {
            self.timeLeft--;
            let timeFraction = Math.max(0, self.timeLeft / self.totalTime);

            // 매 초마다 프로그레스 바 업데이트
            self.timerBar.animate(timeFraction, {duration: 1000});

            if (self.timeLeft <= 0) {
                clearInterval(self.timerId);
                self.isTimeRemain = false;

                if (self.roundResolved || !self.isGameStart) {
                    self.resetTimer();
                    return;
                }

                // 타이머 만료 시 출제자 자동 승리
                if (self.isGameLeader) {
                    self.enterRoundTransitionPending('timeout', timerRound, {
                        retryCount: 0
                    });
                    self.requestTimeoutWinner(timerRound, 0);
                }
            }
        }, 1000);
    },
    /**
     * 타이머 초기화
     */
    /**
     * 타이머에 시간 추가
     * @param {number} seconds 추가할 초
     */
    addTime: function (seconds) {
        if (!this.isGameLeader) return;
        this.timeLeft = Math.min(this.timeLeft + seconds, this.totalTime);
    },
    resetTimer: function () {
        let self = this;
        // 타이머 중지
        clearInterval(self.timerId);
        self.timerId = null;
        self.timeLeft = self.totalTime;

        if (self.timerBar) {
            // 프로그레스 바를 원래 상태로 재설정
            self.timerBar.set(1);
        }
    },
    /**
     * subject 의 각종 띄어쓰기 및 특수문자를 제거하기 위한 func
     * @param {String}str
     * @returns {String} str
     */
    replaceStr: function (str) {
        str = str.replace(/[^a-zA-Z0-9가-힣]/g, '');
        return str;
    },
    showGameRequestModal: function () {
        let self = this;
        let $nickNamePt = $('#nickName_pt');
        self.nickName = localStorage.getItem('nickName');

        // 로그인한 사용자로 닉네임 설정
        $nickNamePt.val(self.nickName);
        $nickNamePt.attr('disabled', true);
        $('#gameRequestModal').modal('show');
    },
    // /**
    //  * 게임 상태 초기화
    //  * TODO 초기화 로직은 나중에 개발 예정
    //  */
    // endGameEvent: function() {
    //     this.isGameStart = false;
    //     this.isGameReady = false;
    //     this.isGameLeader = false;
    //     this.isGameParticipant = false;
    //     this.gameReadyUser = 0;
    //     this.gameUserList = [];
    //
    //     // 캔버스 초기화
    //     this.clearCanvas();
    //
    //     // 타이머 초기화
    //     this.resetTimer();
    //
    //     // 게임 참여자 목록 초기화
    //     this.gameUserList = [];
    //
    //     // 사용자에게 게임 종료 알림
    //     this.showToast("게임이 종료되었습니다. 다시 시작하려면 게임 준비를 클릭하세요.");
    //
    //     // 모든 사용자 UI를 초기 상태로 설정
    //     $('#subjectModal').modal('hide');
    //     $('#catchMindCanvas').modal('hide');
    //     $('#startBtn').hide();
    //     $('#readyBtn').show();
    //     $('#exitBtn').show();
    //     $('#nickName_ld').val('');
    //     $('#nickName_ld').attr('disabled', false);
    //
    //     // 모달 내부의 상태도 초기화
    //     $('.subject-btn').removeClass('active');
    //     $('#titleButtonContainer').empty();
    //     $('#subjectButtonContainer').empty();
    //
    //     // 게임 라운드와 관련된 모든 내부 상태 변수 초기화
    //     this.gameRound = 1;
    //     this.maxClearCount = 3;
    //
    //     // 게임 종료 후 처리 로직 (예: 데이터베이스에 게임 결과 저장)
    //     console.log("게임 결과를 저장합니다.");
    //
    // }

    // 게임 참여자 데이터를 기반으로 모달 내용을 동적으로 생성
    displayGameResults: function (data) {
        let self = this;
        if (!data) {
            console.warn('[CatchMind] 게임 결과 데이터가 없어 결과 모달 표시를 건너뜁니다.');
            self.showToast('게임 결과 데이터를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.');
            return;
        }
        self.alreadyPlayedGame = true;
        // 모달 헤더에 총 게임 라운드 수 표시
        document.getElementById('totalGameRounds').textContent = `총 게임 라운드: ${data.totalGameRound}`;

        // 게임 결과 목록 업데이트
        let list = document.getElementById('gameResultsList');
        list.innerHTML = ''; // 목록 초기화
        data.gameUserList.forEach((user, index) => {
            let item = document.createElement('li');
            item.className = 'list-group-item';
            if (index === 0) { // 첫 번째 항목이 우승자
                item.classList.add('winner');
                self.showToast(`최종 우승자는 ${user.nickName} 입니다!`);
            }
            item.textContent = `${user.nickName} - 점수: ${user.score}`;
            list.appendChild(item);
        });

        $('#gameResultsModal').modal('show');
    },
    preventGameEvent : function (){
        $('#subjectModal').modal('hide').attr('disabled', true);
    }
}

// Test Module with AI Integration
var currentTest = {
    questions: [],
    answers: [],
    currentIndex: 0,
    startTime: null,
    timerInterval: null,
    category: null,
    useAI: true
};

var TEST_QUESTIONS_COUNT = 5;

function startTest() {
    var user = getCurrentUser();
    
    if (!user) {
        showToast('Please login first', 'error');
        return;
    }
    
    if (!user.resume || !user.resume.jobCategory) {
        showToast('Upload resume first', 'error');
        showDashSection('resume');
        return;
    }
    
    var category = user.resume.jobCategory;
    
    // Show loading state
    document.getElementById('testStart').innerHTML = '<div style="text-align:center;padding:40px"><div class="loader"></div><p>Generating questions with AI...</p></div>';
    
    // Try AI first, fallback to local
    if (currentTest.useAI && window.aiModule) {
        window.aiModule.generateQuestionsWithAI(category, TEST_QUESTIONS_COUNT, function(questions) {
            initTest(questions, category);
        });
    } else {
        var questions = getQuestionsForTest(category);
        initTest(questions, category);
    }
}

function initTest(questions, category) {
    if (!questions || questions.length === 0) {
        showToast('No questions available', 'error');
        showDashSection('resume');
        return;
    }
    
    currentTest = {
        questions: questions,
        answers: [],
        currentIndex: 0,
        startTime: Date.now(),
        timerInterval: null,
        category: category
    };
    
    document.getElementById('testStart').style.display = 'none';
    document.getElementById('testContainer').style.display = 'block';
    document.getElementById('testComplete').style.display = 'none';
    
    document.getElementById('qTotal').textContent = questions.length;
    
    startProctoring();
    startTimer();
    showQuestion(0);
}

function getQuestionsForTest(category) {
    var questionBank = window.mockData.questionBank;
    var categoryQuestions = questionBank[category] || questionBank.plumbing;
    
    // Shuffle
    var shuffled = [];
    var indices = [];
    for (var i = 0; i < categoryQuestions.length; i++) {
        indices.push(i);
    }
    
    // Fisher-Yates shuffle
    for (var j = indices.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var temp = indices[j];
        indices[j] = indices[k];
        indices[k] = temp;
    }
    
    for (var l = 0; l < Math.min(TEST_QUESTIONS_COUNT, categoryQuestions.length); l++) {
        shuffled.push(categoryQuestions[indices[l]]);
    }
    
    return shuffled;
}

function showQuestion(index) {
    if (index >= currentTest.questions.length) {
        completeTest();
        return;
    }
    
    var question = currentTest.questions[index];
    
    document.getElementById('qNum').textContent = index + 1;
    document.getElementById('questionText').textContent = question.question;
    
    var catName = 'General';
    if (window.mockData.jobCategories[currentTest.category]) {
        catName = window.mockData.jobCategories[currentTest.category].name;
    }
    document.getElementById('questionCategory').textContent = catName;
    
    var progress = ((index + 1) / currentTest.questions.length) * 100;
    document.getElementById('progressFill').style.width = progress + '%';
    
    document.getElementById('answerText').value = '';
    var transcriptEl = document.getElementById('voiceTranscript');
    if (transcriptEl) {
        transcriptEl.textContent = 'Speech will appear here...';
        transcriptEl.classList.remove('final');
    }
    
    setAnswerMode('text');
}

function setAnswerMode(mode) {
    var textInputArea = document.getElementById('textInputArea');
    var voiceInputArea = document.getElementById('voiceInputArea');
    var textModeBtn = document.getElementById('textModeBtn');
    var voiceModeBtn = document.getElementById('voiceModeBtn');
    
    if (mode === 'text') {
        textInputArea.style.display = 'block';
        voiceInputArea.style.display = 'none';
        textModeBtn.classList.add('active');
        voiceModeBtn.classList.remove('active');
    } else {
        textInputArea.style.display = 'none';
        voiceInputArea.style.display = 'block';
        textModeBtn.classList.remove('active');
        voiceModeBtn.classList.add('active');
    }
}

function submitAnswer() {
    var answerText = '';
    var textMode = document.getElementById('textInputArea').style.display !== 'none';
    
    if (textMode) {
        answerText = document.getElementById('answerText').value.trim();
    } else {
        var transcript = document.getElementById('voiceTranscript');
        if (transcript && transcript.classList.contains('final')) {
            answerText = transcript.textContent.trim();
        }
    }
    
    if (!answerText) {
        showToast('Please provide an answer', 'warning');
        return;
    }
    
    var question = currentTest.questions[currentTest.currentIndex];
    currentTest.answers.push({
        questionId: question.id || 'q' + currentTest.currentIndex,
        text: answerText,
        timestamp: Date.now()
    });
    
    currentTest.currentIndex++;
    
    if (currentTest.currentIndex >= currentTest.questions.length) {
        completeTest();
    } else {
        showQuestion(currentTest.currentIndex);
    }
}

function skipQuestion() {
    var question = currentTest.questions[currentTest.currentIndex];
    currentTest.answers.push({
        questionId: question.id || 'q' + currentTest.currentIndex,
        text: '',
        skipped: true,
        timestamp: Date.now()
    });
    
    currentTest.currentIndex++;
    
    if (currentTest.currentIndex >= currentTest.questions.length) {
        completeTest();
    } else {
        showQuestion(currentTest.currentIndex);
    }
}

function completeTest() {
    if (currentTest.timerInterval) {
        clearInterval(currentTest.timerInterval);
    }
    
    stopProctoring();
    
    if (document.fullscreenElement) {
        document.exitFullscreen();
    }
    
    var evaluation = evaluateTest(currentTest.answers, currentTest.questions);
    var timeTaken = Math.floor((Date.now() - currentTest.startTime) / 1000);
    
    var testResult = {
        id: 'test' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        category: currentTest.category,
        score: evaluation.averageScore,
        totalQuestions: evaluation.totalQuestions,
        correctAnswers: Math.round((evaluation.averageScore / 100) * evaluation.totalQuestions),
        timeTaken: timeTaken,
        answers: currentTest.answers,
        evaluation: evaluation,
        aiGenerated: currentTest.useAI
    };
    
    var user = getCurrentUser();
    if (user) {
        if (!user.tests) user.tests = [];
        user.tests.push(testResult);
        
        var users = getAllUsers();
        for (var i = 0; i < users.length; i++) {
            if (users[i].id === user.id) {
                users[i] = user;
                break;
            }
        }
        localStorage.setItem('users', JSON.stringify(users));
        localStorage.setItem('currentUser', JSON.stringify(user));
    }
    
    document.getElementById('testContainer').style.display = 'none';
    document.getElementById('testComplete').style.display = 'block';
    document.getElementById('previewScore').textContent = evaluation.averageScore + '%';
    
    showToast('Test completed!', 'success');
    updateDashboard();
}

function submitTest(forced) {
    while (currentTest.currentIndex < currentTest.questions.length) {
        skipQuestion();
    }
    completeTest();
    if (forced) {
        showToast('Test auto-submitted', 'warning');
    }
}

function startTimer() {
    var startTime = Date.now();
    
    currentTest.timerInterval = setInterval(function() {
        var elapsed = Math.floor((Date.now() - startTime) / 1000);
        var minutes = Math.floor(elapsed / 60);
        var seconds = elapsed % 60;
        
        var display = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
        document.getElementById('timerDisplay').textContent = display;
    }, 1000);
}

function resetTestUI() {
    document.getElementById('testStart').style.display = 'block';
    document.getElementById('testContainer').style.display = 'none';
    document.getElementById('testComplete').style.display = 'none';
    document.getElementById('answerText').value = '';
    
    // Reset test start content
    document.getElementById('testStart').innerHTML = '<div class="test-instructions"><h3>Before You Begin</h3><ul><li>⚠️ Fullscreen required during test</li><li>⚠️ More than 4 tab switches = auto-submit</li><li>🎤 Answer via voice or text (any language)</li></ul><button class="btn btn-primary btn-lg" onclick="startTest()">🚀 Start Test</button></div>';
}

function canTakeTest() {
    var user = getCurrentUser();
    return user && user.resume && user.resume.jobCategory;
}

function getTestStatus(user) {
    if (!user || !user.tests || user.tests.length === 0) {
        return { status: 'not_taken', text: 'Not Taken' };
    }
    
    var latestTest = user.tests[user.tests.length - 1];
    return {
        status: 'taken',
        text: 'Completed',
        score: latestTest.score,
        date: latestTest.date
    };
}


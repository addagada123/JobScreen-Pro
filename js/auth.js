// Authentication Module - Fixed without eval
var ADMIN_EMAIL = 'admin@jobscreen.com';

function getCurrentUser() {
    var userStr = localStorage.getItem('currentUser');
    if (userStr) {
        try {
            return JSON.parse(userStr);
        } catch (e) {
            return null;
        }
    }
    return null;
}

function getAllUsers() {
    var usersStr = localStorage.getItem('users');
    if (usersStr) {
        try {
            return JSON.parse(usersStr);
        } catch (e) {
            return [];
        }
    }
    return [];
}

function initializeUsers() {
    if (!localStorage.getItem('users')) {
        localStorage.setItem('users', JSON.stringify(window.mockData.sampleUsers));
    }
    if (!localStorage.getItem('adminRequests')) {
        localStorage.setItem('adminRequests', JSON.stringify([]));
    }
    if (!localStorage.getItem('admin')) {
        localStorage.setItem('admin', JSON.stringify({ 
            id: 'admin1', 
            email: ADMIN_EMAIL, 
            password: 'admin123', 
            role: 'admin', 
            name: 'Admin' 
        }));
    }
}

function handleLogin(e) {
    e.preventDefault();
    var email = document.getElementById('loginEmail').value.trim().toLowerCase();
    var pwd = document.getElementById('loginPassword').value;
    
    // Check admin login
    if (email === ADMIN_EMAIL) {
        var admin = JSON.parse(localStorage.getItem('admin'));
        if (admin && admin.password === pwd) {
            admin.role = 'admin';
            localStorage.setItem('currentUser', JSON.stringify(admin));
            showPage('admin');
            updateNavForUser(admin);
            return;
        }
    }
    
    // Check regular user login
    var users = getAllUsers();
    var user = null;
    for (var i = 0; i < users.length; i++) {
        if (users[i].email.toLowerCase() === email && users[i].password === pwd) {
            user = users[i];
            break;
        }
    }
    
    if (!user) {
        showToast('Invalid credentials', 'error');
        return;
    }
    
    // Check if user requested admin access but not yet approved
    if (user.pendingAdmin === true) {
        showToast('Your admin request is pending. Wait for approval.', 'warning');
        return;
    }
    
    localStorage.setItem('currentUser', JSON.stringify(user));
    showPage('dashboard');
    updateDashboard();
    showToast('Login successful!', 'success');
}

function handleSignup(e) {
    e.preventDefault();
    var name = document.getElementById('signupName').value.trim();
    var email = document.getElementById('signupEmail').value.trim().toLowerCase();
    var pwd = document.getElementById('signupPassword').value;
    var reqAdm = document.getElementById('requestAdmin');
    var reqAdmChecked = reqAdm ? reqAdm.checked : false;
    
    var users = getAllUsers();
    
    // Check if email exists
    var emailExists = false;
    for (var i = 0; i < users.length; i++) {
        if (users[i].email.toLowerCase() === email) {
            emailExists = true;
            break;
        }
    }
    
    if (emailExists) {
        showToast('Email already exists', 'error');
        return;
    }
    
    var newUser = { 
        id: 'u' + Date.now(), 
        name: name, 
        email: email, 
        password: pwd, 
        role: 'user', 
        resume: null, 
        tests: [],
        pendingAdmin: reqAdmChecked,
        createdAt: new Date().toISOString()
    };
    
    if (reqAdmChecked) {
        // Add to admin requests
        var requests = JSON.parse(localStorage.getItem('adminRequests') || '[]');
        requests.push({ 
            id: 'req' + Date.now(), 
            userId: newUser.id, 
            name: name, 
            email: email, 
            status: 'pending',
            requestedAt: new Date().toISOString()
        });
        localStorage.setItem('adminRequests', JSON.stringify(requests));
        
        // Save user as pending admin
        users.push(newUser);
        localStorage.setItem('users', JSON.stringify(users));
        
        showToast('Admin request sent! Wait for approval.', 'success');
        
        setTimeout(function() {
            showPage('login');
            showToast('Admin request pending. Login after approval.', 'info');
        }, 1500);
        return;
    }
    
    // Regular user signup
    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));
    
    showToast('Account created! Please login.', 'success');
    
    setTimeout(function() {
        showPage('login');
    }, 1000);
}

// Google Sign-In Handler
function handleGoogleSignIn(googleUser) {
    var profile = googleUser.getBasicProfile();
    var email = profile.getEmail().toLowerCase();
    var name = profile.getName();
    var id = profile.getId();
    
    var users = getAllUsers();
    
    // Check if user already exists
    var user = null;
    for (var i = 0; i < users.length; i++) {
        if (users[i].email.toLowerCase() === email) {
            user = users[i];
            break;
        }
    }
    
    if (!user) {
        // Create new user
        user = {
            id: 'google_' + id,
            name: name,
            email: email,
            password: '',
            role: 'user',
            resume: null,
            tests: [],
            googleId: id,
            pendingAdmin: false,
            createdAt: new Date().toISOString()
        };
        users.push(user);
        localStorage.setItem('users', JSON.stringify(users));
    }
    
    // Check if admin request is pending
    if (user.pendingAdmin === true) {
        showToast('Your admin request is pending. Wait for approval.', 'warning');
        return;
    }
    
    localStorage.setItem('currentUser', JSON.stringify(user));
    showPage('dashboard');
    updateDashboard();
    showToast('Welcome ' + name + '!', 'success');
}

function handleGoogleLoginFailure(error) {
    console.error('Google login failed:', error);
    showToast('Google login failed. Try again.', 'error');
}

function logout() {
    localStorage.removeItem('currentUser');
    showPage('landing');
    document.getElementById('navAuth').style.display = 'flex';
    document.getElementById('navUser').style.display = 'none';
    showToast('Logged out successfully', 'info');
}

function checkAuth() {
    var u = getCurrentUser();
    if (u) {
        if (u.role === 'admin' || u.email === ADMIN_EMAIL) {
            showPage('admin');
            updateAdminDashboard();
        } else {
            showPage('dashboard');
            updateDashboard();
        }
    }
}

function updateNavForUser(user) {
    var navAuth = document.getElementById('navAuth');
    var navUser = document.getElementById('navUser');
    var userName = document.getElementById('userName');
    
    if (user) {
        navAuth.style.display = 'none';
        navUser.style.display = 'flex';
        userName.textContent = user.name || user.email.split('@')[0];
    } else {
        navAuth.style.display = 'flex';
        navUser.style.display = 'none';
    }
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', function() {
    initializeUsers();
    checkAuth();
});

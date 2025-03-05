import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css'; 

function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otpSent, setOtpSent] = useState(false); // Track if OTP was sent
    const [notification, setNotification] = useState(''); // For non-blocking notifications
    const navigate = useNavigate();

    async function handleSubmit(event) {
        event.preventDefault();

        if (!email.trim()) {
            setNotification("Email field cannot be empty.");
            return;
        }

        if (!password.trim()) {
            setNotification("Password field cannot be empty.");
            return;
        }

        try {
            // Attempt to log in and retrieve user data
            var response = await axios.post('http://localhost:8081/login', { email, password });
            setNotification("Login successful!");
            sessionStorage.setItem('userEmail', email); // Store email in sessionStorage
            sessionStorage.setItem('userId', response.data.userId); // Store the user ID in sessionStorage
            alert(`You are successfully logged in as a user. Welcome to our application.`);
            navigate('/GroupForm'); // Redirect to the main page after successful login
        } catch (err) {
            console.error("Error logging in:", err.response ? err.response.data : err.message);

            // Check if error is due to unverified email and OTP is not sent yet
            if (err.response && err.response.status === 403 && !otpSent) {
                setNotification("Email not verified. Sending a new OTP...");
                sendNewOTP(email); // Trigger OTP send
            } else {
                setNotification("Error logging in: " + (err.response ? err.response.data.error : err.message));
            } 
        }
    }

    // Function to send a new OTP
    async function sendNewOTP(email) {
        try {
            const response = await axios.post('http://localhost:8081/resend-otp', { email });
            setOtpSent(true); // Set OTP sent only if successful
            setNotification(response.data.message); // Notify user OTP was resent
            navigate('/verify-otp', { state: { email } }); // Redirect to OTP verification with email in state
        } catch (err) {
            console.error("Error resending OTP:", err.response ? err.response.data : err.message);
            setNotification("Error resending OTP. Please try again later.");
        }
    }

    return (
        <div style={{
            height: '100vh',
            background: 'linear-gradient(180deg, #eae0f5, #c3a4f6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}> 
            <div className="container d-flex flex-column align-items-center justify-content-center vh-100">
                <h2 className="mb-4">Login</h2>
                {notification && <div className="alert alert-info w-100 text-center">{notification}</div>}
                <form onSubmit={handleSubmit} className="w-100" style={{ maxWidth: '400px' }}>
                    <div className="form-group mb-3">
                        <label>Email:</label>
                        <input
                            type="email"
                            className="form-control"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <div className="form-group mb-3">
                        <label>Password:</label>
                        <input
                            type="password"
                            className="form-control"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="btn btn-primary w-100">Login</button>
                </form>
                <div className="text-center mt-3">
                    <span>Create an account? </span>
                    <button
                        className="btn btn-link p-0"
                        onClick={() => navigate('/register')}
                        style={{ fontWeight: 'bold', color: 'white', textDecoration: 'underline' }}
                    >
                        Register
                    </button>
                </div>
            </div>
        </div>
    );
}

export default Login;

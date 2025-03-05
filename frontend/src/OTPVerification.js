import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css'; 

const OTPVerification = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { email } = location.state || {}; // Get email from the state

    const [otp, setOtp] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [otpExpired, setOtpExpired] = useState(false);
    const [expirationTime, setExpirationTime] = useState(null);

    useEffect(() => {
        const checkOtpExpiration = () => {
            if (expirationTime) {
                return new Date() > new Date(expirationTime);
            }
            return false;
        };

        const interval = setInterval(() => {
            if (checkOtpExpiration()) {
                setOtpExpired(true);
            }
        }, 60000);

        return () => clearInterval(interval);
    }, [expirationTime]);

    const handleOtpVerification = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');

        try {
            const response = await axios.post('http://localhost:8081/verify-otp', { otp });
            setMessage(response.data.message);
            setExpirationTime(null);
            setOtpExpired(false);

            localStorage.setItem('authToken', response.data.token);
            alert(response.data.message);
            navigate('/login');
        } catch (error) {
            if (error.response) {
                setMessage(error.response.data.error);
                if (error.response.data.error === "Expired OTP") {
                    setOtpExpired(true);
                }
                if (error.response.data.resendOtp) {
                    setOtpExpired(true);
                }
            } else {
                setMessage("An unexpected error occurred.");
            }
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setLoading(true);
        setMessage('');

        try {
            const response = await axios.post('http://localhost:8081/resend-otp', { email }); // Use email from state
            setMessage(response.data.message);
            setExpirationTime(response.data.otp_expiration);
            setOtpExpired(false);
        } catch (error) {
            if (error.response) {
                setMessage(error.response.data.error);
            } else {
                setMessage("An unexpected error occurred.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            height: '100vh',
            background: 'linear-gradient(180deg, #eae0f5, #c3a4f6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
        }}>             
            <div className="container mt-5">
                <h2 className="mb-4">OTP Verification</h2>
                <form onSubmit={handleOtpVerification} className="border p-4 rounded shadow">
                    <div className="mb-3">
                        <label htmlFor="otpInput" className="form-label">OTP:</label>
                        <input
                            type="text"
                            className="form-control"
                            id="otpInput"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={loading}>
                        {loading ? 'Verifying...' : 'Verify OTP'}
                    </button>
                    {otpExpired && (
                        <button onClick={handleResendOtp} className="btn btn-link" disabled={loading}>
                            {loading ? 'Sending...' : 'Resend OTP'}
                        </button>
                    )}
                    {message && <p className="mt-3">{message}</p>}
                </form>
            </div>
        </div>
        

    );
};

export default OTPVerification;

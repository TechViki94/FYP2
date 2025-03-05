import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import { ProgressBar } from 'react-bootstrap';

const Register = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [name, setName] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);  // State for loading
    const navigate = useNavigate();

    const handleRegister = async (e) => {
        e.preventDefault();

        setLoading(true);
        setMessage(''); // Clear previous messages

        // Email validation regex
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            setMessage("Invalid email format. Please enter a valid email address.");
            setLoading(false);  
            return;
        }
        // Password validation: must contain at least one uppercase letter, one number, and one special character
        const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) {
            setMessage("Password is too simple. Please include at least one uppercase letter, one number, and one special character.");
            setLoading(false);  
            return;
        }

        // Check if password and confirmPassword match
        if (password !== confirmPassword) {
            setMessage("Passwords do not match. Please try again.");
            setLoading(false);  
            return;
        }

        if (contactNumber.length > 12) {
            setMessage("Contact number is too long. Please enter a valid contact number.");
            setLoading(false);  
            return;
        } else if (contactNumber.length < 10) {
            setMessage("Please enter a valid contact number.");
            setLoading(false);  
            return;
        }

        try {
            const response = await axios.post('http://localhost:8081/register', {
                email,
                password,
                confirmPassword,
                name,
                contactNumber,
            });
            alert(response.data.message);
            navigate('/verify-otp', { state: { email } });
        } catch (error) {
            if (error.response) {
                setMessage(error.response.data.error);
            } else {
                setMessage("An error occurred. Please try again.");
            }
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
            <div className="container d-flex flex-column align-items-center justify-content-center vh-100">
                <h2 className="mb-4">Register</h2>
                <form onSubmit={handleRegister} className="w-100" style={{ maxWidth: '400px' }}>
                    <div className="form-group mb-3">
                        <label>Name:</label>
                        <input
                            type="text"
                            className="form-control"
                            placeholder="Name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group mb-3">
                        <label>Email:</label>
                        <input
                            type="text"
                            className={`form-control ${!email && message.includes("email") ? "is-invalid" : ""}`}
                            placeholder="Email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <div className="form-group mb-3">
                        <label>Password:</label>
                        <input
                            type="password"
                            className="form-control"
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group mb-3">
                        <label>Confirm Password:</label>
                        <input
                            type="password"
                            className="form-control"
                            placeholder="Confirm Password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group mb-3">
                        <label>Contact Number:</label>
                        <input
                            type="text"
                            className="form-control"
                            placeholder="Contact Number"
                            value={contactNumber}
                            onChange={(e) => setContactNumber(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                        {loading ? 'Registering...' : 'Register'}
                    </button>
                </form>
                {loading && (
                    <ProgressBar animated now={100} style={{ marginTop: '10px' }} />
                )}
                {message && <p className="alert alert-info mt-3">{message}</p>}
                <div className="text-center mt-3">
                    <span>Already have an account? </span>
                    <button
                        className="btn btn-link p-0"
                        onClick={() => navigate('/login')}
                        style={{ fontWeight: 'bold', color: 'white', textDecoration: 'underline' }}
                    >
                        Login
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Register;

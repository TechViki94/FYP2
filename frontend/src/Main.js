import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';

function Main() {
    const [name, setName] = useState('');
    const email = sessionStorage.getItem('userEmail');
    const navigate = useNavigate();
    const [userId, setUserId] = useState(null);
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false); // To handle loading state
    const [error, setError] = useState(null); // To handle error state

    useEffect(() => {
        const userId = sessionStorage.getItem('userId');
        if (userId) {
            setUserId(userId);
        } else {
            window.location.href = '/login';  // Redirect to login if no userId
        }
    }, []);

    useEffect(() => {
        if (userId) {
            const fetchUserData = async () => {
                try {
                    const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
                    if (response.data && response.data.name) {
                        setName(response.data.name);
                    }
                } catch (error) {
                    console.error("Error fetching user data:", error);
                }
            };
            fetchUserData();
        }
    }, [userId]);

    const handleProfileClick = () => {
        navigate('/profile');
    };

    const handleHistory = () => {
        navigate('/history');
    };

    const handleLogout = () => {
        const confirmation = window.confirm("Are you sure want to logout?");
        if(confirmation) {
            alert("You will be logged out of your account!")
            sessionStorage.removeItem('userId');
            sessionStorage.removeItem('userEmail');
            window.location.href = '/login';  // Redirect to login page
        }
    };

    const { getRootProps, getInputProps } = useDropzone({
        accept: '.mp3, .mp4, .wav, .avi, .wmv, .mov',
        onDrop: (acceptedFiles) => {
            setFile(acceptedFiles[0]);
        },
        maxSize: 1073741824,  // 1 GB file size limit
    });

    const handleFileUpload = async () => {
        if (!file) {
            alert('Please select a file to upload.');
            return;
        }

        if (file.size > 1073741824) {  // Check for max file size
            alert('File is too large. Maximum size is 1 GB.');
            return;
        }

        setUploading(true);
        setError(null);

        const formData = new FormData();
        formData.append('file', file);
        formData.append('userId', userId);

        try {
            const response = await axios.post('http://localhost:8081/uploads', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (response.data && response.data.success) {
                alert('File uploaded successfully!');
                setFile(null);  // Clear selected file
            } else {
                setError(response.data.message || 'File upload failed');
            }
        } catch (error) {
            console.error("File upload error:", error);
            setError('File upload failed. Please check your connection and try again.');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className='background'>
            <nav className="navbar navbar-expand-lg">
                <div className="container-fluid d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center">
                        <button onClick={'#'} className='logoName'>
                            <p className='logo'>E</p>
                            <p className='name'>EaseMin</p>
                        </button>

                        <div style={{ width: '30px' }}></div>
                        <button className="btn profile" onClick={handleProfileClick}>{name}</button>
                        <button className="btn logout" onClick={handleLogout}>Log Out</button>
                    </div>

                    <div>
                        <button onClick={'#'} className='funcNav'>Transcribe</button>
                        <button onClick={'#'} className='funcNav'>Summary</button>
                        <button onClick={handleHistory} className='funcNav'>View History</button>
                    </div>
                </div>
            </nav>

            <div style={{ padding: '20px' }}>
                <h1>Welcome to the Main Page</h1>
                {userId ? (
                    <>
                        <p>User ID: {userId}</p>
                        <p>Email: {email}</p>
                    </>
                ) : (
                    <p>User not logged in.</p>
                )}
                <Link to="/GroupForm">
                    <button className="btn btn-primary">Go to Group Form</button>
                </Link>

                <div {...getRootProps({ className: 'dropzone' })}
                    style={{
                        marginTop: '20px',
                        border: '2px dashed #ccc',
                        padding: '40px',
                        textAlign: 'center',
                    }}>
                    <input {...getInputProps()} />
                    <p>Drag and drop your file here, or click to select a file</p>
                </div>
                {file && (
                    <div>
                        <p>Selected file: {file.name}</p>
                        <button onClick={handleFileUpload} disabled={uploading}>
                            {uploading ? 'Uploading...' : 'Upload File'}
                        </button>
                    </div>
                )}
                {error && <p className="error">{error}</p>}
            </div>
        </div>
    );
}

export default Main;

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import { BiBell } from "react-icons/bi";
import Notification from './Notification';

function FilesPage() {
    const { groupId } = useParams();  // Get the groupId from the URL
    const [files, setFiles] = useState([]);
    const [notification, setNotification] = useState('');
    const [loading, setLoading] = useState(true); // Track loading state
    const [userId, setUserId] = useState(null);
    const [name, setName] = useState(''); 
    const [showModal, setShowModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null); // State to hold selected file
    const [viewStatus, setViewStatus] = useState([]);
    const [showViewStatusModal, setShowViewStatusModal] = useState(false);
    const [selectedFileId, setSelectedFileId] = useState(null);
    const navigate = useNavigate();
    const [minutes, setMinutes] = useState([]);
    const [open, setOpen] = useState(false); 
    const [reminderStatus, setReminderStatus] = useState({});

    useEffect(() => {
        axios.get('http://localhost:8081/api/meeting-minutes')
            .then(response => {
                console.log('Fetched data:', response.data); 
                setMinutes(response.data); // No need for mapping if no additional processing is needed
            })
            .catch(error => console.error('Error fetching meeting minutes:', error));
    }, []); // Empty dependency array prevents infinite re-renders
    

    useEffect(() => {
        const fetchReminderStatus = async () => {
            try {
                const response = await axios.get(`http://localhost:8081/check-reminder`);
                setReminderStatus(response.data); // Expected format: { "fileId-userId": true/false }
            } catch (error) {
                console.error('Error fetching reminder status:', error);
            }
        };
        fetchReminderStatus();
    }, []);
    

    useEffect(() => {
        const userId = sessionStorage.getItem('userId');
        if (userId) {
            setUserId(userId);
        } else {
            window.location.href = '/login';  
        }
    }, []);

    useEffect(() => {
        // Fetch files for the selected group
        const fetchFiles = async () => {
            try {
                const response = await axios.get(`http://localhost:8081/groups/${groupId}/files`);
                if (response.data.files && response.data.files.length === 0) {
                    setNotification('No files have been saved into this group yet.');
                    setFiles([]);  // Ensure no files are set
                    setTimeout(() => {
                        navigate(-1); // Navigate to the previous page after 3 seconds
                    }, 3000); // Delay before navigating
                } else {
                    setFiles(response.data.files);
                    setNotification('');  // Clear notification if files are present
                }
            } catch (err) {
                setNotification('No files have been saved into this group yet.');
            } finally {
                setLoading(false); 
            }
        };

        fetchFiles();
    }, [groupId,navigate]);

    useEffect(() => {
        // If userId exists, fetch user data from the backend
        if (userId) {
            const fetchUserData = async () => {
                try {
                    // Sending GET request to the backend API with userId as a query parameter
                    const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
                    // Assuming the response contains a 'username' field
                    if (response.data && response.data.name) {
                        setName(response.data.name); // Set the username in the state
                    }
                } catch (error) {
                    console.error("Error fetching user data:", error);
                }
            };
            
            fetchUserData();
        }
    }, [userId]); // Runs when userId changes

    const handleProfileClick = () => {
        navigate('/profile'); 
    };

    const handleHomepage = () => {
        window.location.href = '/GroupForm';  
    };

    const handleHistory = () => {
        window.location.href = '/history';
    }

    const handleTranscribe = () => {
        navigate('/transcribe');
    };

    const handleSummary = () => {
        navigate('/SummaryList');
    }

    const handleLogout = () => {
        sessionStorage.removeItem('userId');
        sessionStorage.removeItem('userEmail');
        window.location.href = '/login';  // Redirect to login page
    };

    const getFileType = (filePath) => {
        const extension = filePath.split('.').pop().toLowerCase();
        if (['mp4', 'mov', 'avi', 'ogv'].includes(extension)) {
            return 'video';
        } else if (['mp3', 'wav', 'ogg'].includes(extension)) {
            return 'audio';
        } else if (['pdf'].includes(extension)) {
            return 'pdf';
        } else if (['docx', 'doc'].includes(extension)) {
            return 'word';
        } else {
            return 'unknown';
        }
    };

    const handleFileClick = (filePath) => {
        const fileName = filePath.split('/').pop();
        const fileType = getFileType(fileName);
        setSelectedFile({ filePath: fileName, fileType });
        setShowModal(true); // Show modal when a file is clicked
        if (userId) {
            const trackFileAccess = async () => {
                try {
                    const response = await axios.post('http://localhost:8081/track-file-access', {
                        userId,
                        fileName: fileName,
                        groupName: groupId, // Assuming groupId is passed here
                        filePath: filePath
                    });
                    console.log(response.data); // Log the response for confirmation
                } catch (error) {
                    alert('Error tracking file access:', error);
                }
            };            
    
            trackFileAccess();
        }
    };

    const renderFileContent = () => {
        if (!selectedFile) return null;
        const { filePath, fileType } = selectedFile;

        switch (fileType) {
            case 'video':
                return (
                    <div className="video-player">
                        <video controls width="100%">
                            <source src={`http://localhost:8081/files/${filePath}`} type="video/mp4" />
                            Your browser does not support the video tag.
                        </video>
                    </div>
                );
            case 'audio':
                return (
                    <div className="audio-player">
                        <audio controls>
                            <source src={`http://localhost:8081/files/${filePath}`} type="audio/mpeg" />
                            Your browser does not support the audio element.
                        </audio>
                    </div>
                );
            case 'pdf':
                return (
                    <div className="pdf-viewer">
                        <embed src={`http://localhost:8081/files/${filePath}`} width="100%" height="600px" />
                    </div>
                );
            case 'word':
                return (
                    <div className="word-viewer">
                        <iframe src={`http://localhost:8081/files/${filePath}`} width="100%" height="600px"></iframe>
                    </div>
                );
            default:
                return <div>File type not supported</div>;
        }
    };

    const fetchViewStatus = async (fileId, uploadedBy) => {
    
        setSelectedFileId(fileId);
        try {
            const response = await axios.get(`http://localhost:8081/files/${fileId}/view-status?userId=${userId}`);
            setViewStatus(response.data);
            setShowViewStatusModal(true);
        } catch (error) {
            console.error('Error fetching view status:', error);
        }
    };

    
    const handleRemind = async (userId, fileId) => {
        if (!userId || !fileId) {
            alert('Missing user ID or file ID!');
            return;
        }
    
        // Check if reminder was already sent
        if (reminderStatus[`${fileId}-${userId}`]) {
            alert('Reminder has already been sent for this file and user.');
            return;
        }
    
        try {
            const response = await axios.post('http://localhost:8081/send-reminder', {
                userId,
                fileId, // Include fileId to match your database schema
            });
    
            console.log(response.data); // Debugging
            alert('Reminder sent successfully!');
    
            // Update state to prevent future duplicate sends
            setReminderStatus(prevStatus => ({
                ...prevStatus,
                [`${fileId}-${userId}`]: true, // Mark as sent
            }));
    
        } catch (error) {
            console.error('Error sending reminder:', error.response?.data || error.message);
            alert('Error sending reminder: ' + (error.response?.data?.error || error.message));
        }
    };

    const handleDisplaySummary = async (fileId) => {
        try {
            const response = await axios.get(`http://localhost:8081/meeting-minutes/files/${fileId}`);
            
            console.log("API Response:", response.data); // Debugging
            const minutesId = response.data?.id; // Ensure property exists
    
            if (minutesId) {
                navigate(`/meeting-minutes/${minutesId}`);
            } else {
                alert("No meeting minutes found for this file.");
            }
        } catch (error) {
            console.error("Error fetching minutes ID:", error);
            alert("Failed to fetch meeting minutes. Please try again.");
        }
    };
    
    
    
    return (
        <div className='background'>
            <nav className="navbar navbar-expand-lg">
                <div className="container-fluid d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center"> 
                    <button style={{backgroundColor:'transparent'}} onClick={handleHomepage} className='logoName'> 
                    <p className='logo'>E</p>
                    <p className='name'>EaseMin</p>
                    </button>
                    
                    <div style={{ width: '30px' }}></div>
                    <button className="btn profile" onClick={handleProfileClick}>{name}</button>
                    <button className="btn logout" onClick={handleLogout}>Log Out</button>
                </div>

                {/* Right Section with Function Buttons */}
                <div>
                    <button onClick={handleTranscribe} className='funcNav'>Transcribe</button>
                    <button onClick={handleSummary} className='funcNav'>Summary</button>
                    <button onClick={handleHistory} className='funcNav'>View History</button>
                    <button className="notification" onClick={() => setOpen(!open)}>
                        <BiBell size={25} />
                    </button>

                    <Notification userId={userId} open={open} setOpen={setOpen} />
                </div>
                </div>
            </nav>
            <div className="container mt-5">
                <button className="btn btn-secondary" onClick={() => navigate(-1)}>
                    &lt; Back
                </button>
                <br /><br />
                <h3>List of files</h3>
                {notification && <div className="alert alert-info">{notification}</div>}
                {loading ? (
                    <div>Loading...</div> // Show loading message until data is fetched
                ) : (
                    files.length > 0 ? (
                        <table className="table">
                            <thead className='title'>
                                <tr className={groupId}>
                                    <th style={{ width: '40%' }}>File Name</th>
                                    <th style={{ textAlign: 'center', width: '12%' }}>Uploaded By</th>
                                    <th style={{ textAlign: 'center', width: '15%' }}>Uploaded At</th>
                                    <th style={{ textAlign: 'center', width: '12%' }}>View Content</th>
                                    <th style={{ textAlign: 'center', width: '15%' }}>Summary Content</th>
                                    <th style={{ textAlign: 'center', width: '12%' }}></th>
                                </tr>
                            </thead>
                            <tbody>
                                {files.map((file) => (
                                    <tr key={file.id}>
                                        <td>{file.file_name.split('-').slice(1).join('-')}</td>
                                        <td style={{textAlign:'center'}}>{file.name}</td>
                                        <td style={{textAlign:'center'}}>
                                            {new Date(file.uploaded_at).toISOString().slice(0, 19).replace("T", " ")}
                                        </td>
                                        <td style={{textAlign:'center'}}>
                                            <button onClick={() => handleFileClick(file.file_path)} className="btn btn-primary">
                                                View
                                            </button>
                                        </td>
                                        {minutes?.length > 0 && minutes
                                            .filter((minute) => minute.id === file.id)
                                            .map((minute, index) => (
                                                <td key={index} style={{ textAlign: 'center' }}>
                                                    <button 
                                                        onClick={minute.has_summary ? () => handleDisplaySummary(file.id) : undefined} 
                                                        disabled={!minute.has_summary} 
                                                        className={`btn ${minute.has_summary ? 'btn-primary' : 'btn-secondary'}`}
                                                    >
                                                        {minute.has_summary ? 'View Summary' : 'Not Available'}
                                                    </button>
                                                </td>
                                        ))}

                                        {/* <td style={{textAlign:'center'}}>
                                            <button onClick={() => handleDisplaySummary(file.id)} className="btn btn-primary">
                                                View Summary
                                            </button>
                                        </td> */}
                                        <td>
                                            {file.uploaded_by === parseInt(userId) && (

                                            <button onClick={() => fetchViewStatus(file.id, file.uploaded_by)} 
                                            style={{ 
                                                all: 'unset',  // Removes all button default styles
                                                cursor: 'pointer',  // Ensures it still behaves like a button
                                                display: 'inline-flex',  // Ensures it wraps the image properly
                                                alignItems: 'center',  // Aligns the image properly
                                                paddingTop:'10px'
                                            }}>
                                                <img 
                                                    src="/view.png" 
                                                    alt="icon"
                                                    style={{ width: '20px', height: '20px' }} 
                                                />
                                            </button>
                                             )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : null 
                )}
            </div>
            {/* Modal for viewing files */}
            <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>File Preview</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {renderFileContent()}
                </Modal.Body>
            </Modal>

            <Modal show={showViewStatusModal} onHide={() => setShowViewStatusModal(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>File View Status</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <h5>Viewed:</h5>
                    <ul>
                        {viewStatus.viewed?.map(user => <li key={user.id}>{user.name}</li>)}
                    </ul>
                    <h5>Not Viewed:</h5>
                    <ul style={{ paddingLeft: '20px', marginLeft: '0', listStyleType: 'none' }}>
                        {viewStatus.notViewed?.map(user => (
                            <li key={user.id} className="list-item" style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center', 
                                width: '100%', 
                                paddingBottom: '10px',
                                position: 'relative', // Needed for ::before positioning
                                paddingLeft: '15px' // Space for bullet
                            }}>
                                <span style={{ position: 'relative' }}>
                                    <span style={{ 
                                        position: 'absolute', 
                                        left: '-22px', 
                                        top: '43%', 
                                        transform: 'translateY(-50%)',
                                        fontSize: '25px'
                                    }}>•</span> {/* Bullet Point */}
                                    {user.name}
                                </span>  
                                <button
                                    className="btn remind"
                                    onClick={() => handleRemind(user.id, selectedFileId)}
                                    disabled={reminderStatus[`${selectedFileId}-${user.id}`]}
                                >
                                    {reminderStatus[`${selectedFileId}-${user.id}`] ? 'Reminder Sent' : 'Send Reminder'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </Modal.Body>
            </Modal>
        </div>
    );
}

export default FilesPage;
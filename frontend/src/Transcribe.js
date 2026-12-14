import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

function FileHistory() {
    const [history, setHistory] = useState([]);
    const [userId, setUserId] = useState(null);
    const [fileId, setFileId] = useState(null);
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [loadingGif, setLoadingGif] = useState('');
    const [transcriptionData, setTranscriptionData] = useState(null);
    const [filePath, setFilePath] = useState('');
    const [fileType, setFileType] = useState('');
    const [groupName, setGroupName] = useState('');
    const [menuOpen, setMenuOpen] = useState(false); // State for Hamburger Menu
    const navigate = useNavigate();

    useEffect(() => {
        const userId = sessionStorage.getItem('userId');
        if (userId) {
            axios.get(`http://localhost:8081/file-history/${userId}`)
                .then(response => {
                    setHistory(response.data);
                })
                .catch(err => {
                    console.error('Error fetching file history:', err);
                });
        }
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
        window.location.href = '/profile';
    };

    const handleHomepage = () => {
        navigate('/GroupForm');  
    };

    const handleLogout = () => {
        const confirmation = window.confirm("Are you sure you want to logout?");
        if (confirmation) {
            alert("You will be logged out of your account!");
            sessionStorage.removeItem('userId');
            sessionStorage.removeItem('userEmail');
            window.location.href = '/login';
        }
    };

    const getFileType = (filePath) => {
        const extension = filePath.split('.').pop().toLowerCase();
        if (['mp4', 'mov', 'avi'].includes(extension)) {
            return 'video';
        } else if (['mp3', 'wav', 'ogg'].includes(extension)) {
            return 'audio';
        } else if (['pdf'].includes(extension)) {
            return 'pdf';
        } else if (['docx', 'doc'].includes(extension)) {
            return 'docx';
        } else if (['pptx', 'ppt'].includes(extension)) {
            return 'pptx';
        } else {
            return 'unknown';
        }
    };

    const handleSummary = () => {
        navigate('/SummaryList');
    }
    const handleHistory = () => {
        navigate('/history');
    };
    const handleFileClick = async (filePath, groupName) => {
        setLoading(true);
        setFilePath(filePath);
        setGroupName(groupName);
        const fileName = filePath.split('/').pop();
        const fileType = getFileType(fileName);
        setFileType(fileType);

        // Set loading message and GIF based on file type
        switch (fileType) {
            case 'audio':
                setLoadingMessage('Transcribing your audio... We apologize for the delay and appreciate your patience.');
                setLoadingGif('/f40caa1d97c1e279e8641368716449-unscreen.gif');
                break;
            case 'video':
                setLoadingMessage('Transcribing your video... We apologize for the delay and appreciate your patience.');
                setLoadingGif('/f40caa1d97c1e279e8641368716449-unscreen.gif');
                break;
            case 'docx':
                setLoadingMessage('Transcribing your docx...');
                setLoadingGif('/f40caa1d97c1e279e8641368716449-unscreen.gif');
                break;
            case 'pptx':
                setLoadingMessage('Transcribing your pptx...');
                setLoadingGif('/f40caa1d97c1e279e8641368716449-unscreen.gif');
                break;
            default:
                setLoadingMessage('Loading transcription data...');
                setLoadingGif('/f40caa1d97c1e279e8641368716449-unscreen.gif');
        }
        
        try {
            const response = await axios.get('http://localhost:8081/get-group-id', {
                params: { groupName }
            });

            const groupId = response.data.groupId;

            if (userId) {
                const trackFileAccess = async () => {
                    try {
                        await axios.post('http://localhost:8081/track-file-access', {
                            userId,
                            fileName,
                            groupName: groupId,
                            filePath
                        });
                    } catch (error) {
                        console.error('Error tracking file access:', error);
                    }
                };
                trackFileAccess();
            }

            // Adjust delays for different file types
            const delay = (fileType === 'audio' || fileType === 'video') ? 1000 : (fileType === 'docx' || fileType === 'pptx') ? 1000 : 0;

            setTimeout(async () => {
                try {
                    // Fetch transcription data after the delay
                    const transcriptionResponse = await axios.get('http://localhost:8081/get-transcription', {
                        params: { filePath }
                    });
            
                    setTranscriptionData(transcriptionResponse.data.transcription);
                    setLoading(false);
            
                    // Step 1: Retrieve file_id from file_access_history
                    const fileIdResponse = await axios.get('http://localhost:8081/get-file-id', {
                        params: { userId }
                    });
            
                    const fileId = fileIdResponse.data.fileId;
            
                    if (!fileId) {
                        console.error("No file access history found.");
                        return;
                    }
            
                    console.log("Retrieved file_id:", fileId);
            
                    // Step 2: Save transcription data to the database
                    await saveTranscriptionToDB(transcriptionResponse.data.transcription, fileId);
                } catch (error) {
                    console.error('Error during transcription processing:', error);
                    setLoading(false);
                }
            }, delay); // <-- setTimeout correctly closed
            
            } catch (error) { // <-- This 'catch' belongs to an earlier try block. Remove or fix the structure.
                console.error('Error fetching groupId:', error);
                setLoading(false);
            }
        }            

// Function to save transcription with file_id
const saveTranscriptionToDB = async (transcriptionData, fileId) => {
    try {
        const response = await axios.post('http://localhost:8081/save-transcription', {
            user_id: userId,
            file_id: fileId, // Now correctly linked
            file_path: filePath,
            file_type: fileType, 
            group_name: groupName,
            transcription_data: transcriptionData,
        });

        if (response.status === 200) {
            alert("Transcription successfully saved to results table!");
        }
    } catch (error) {
        console.error('Error saving transcription:', error);
        alert("Failed to save transcription. Please try again.");
    }
};

// Ensure the saveTranscriptionToDB function is called with valid data
useEffect(() => {
    if (transcriptionData && userId && filePath && groupName) {
        saveTranscriptionToDB(transcriptionData);
    }
}, [transcriptionData, userId, filePath, groupName]);

    const renderPptxTranscription = (data) => {
        if (!Array.isArray(data) || data.length === 0) {
            return <p>Error: No transcription data available or incorrect format.</p>;
        }
    
        return data.map((slide, index) => (
            <div key={index} style={{ marginBottom: '10px' }}>
                <h4 style={{ color: 'blue', fontSize: '16px' }}>{slide.slide}:</h4>
                <p style={{ fontSize: '15px', fontWeight: 'bold' }}>{slide.text}</p>
            </div>
        ));
    };    

    const renderDocxTranscription = (data) => {
        if (!Array.isArray(data) || data.length === 0) {
            return <p>Error: No transcription data available or the data format is incorrect.</p>;
        }
    
        return data.map((pageData, index) => (
            <div key={index} style={{ marginBottom: '10px' }}>
                <h4 style={{ fontSize: '16px' }}>
                    <span style={{ color: 'blue', display: 'inline' }}>{pageData.page}</span>
                    <span style={{ fontWeight: 'bold', display: 'inline' }}>{pageData.text}</span>
                </h4>
            </div>
        ));
    };    

    const renderAudioTranscription = (data) => {
        if (!Array.isArray(data) || data.length === 0) {
            return <p>Error: No transcription data available or the data format is incorrect.</p>;
        }
    
        return data.map((line, index) => {
            // Remove prefix like "00: " if it exists
            let cleanedLine = line.replace(/^00:\s*/, '');
    
            // Find the first ": " and split only there
            const splitIndex = cleanedLine.indexOf(': ');
            let durationAndSpeaker = '';
            let text = '';
    
            if (splitIndex !== -1) {
                durationAndSpeaker = cleanedLine.substring(0, splitIndex);
                text = cleanedLine.substring(splitIndex + 2);
            } else {
                // Fallback in case there's no ": " separator
                durationAndSpeaker = cleanedLine;
                text = '[No transcription text available]';
            }
    
            return (
                <div key={index} style={{ marginBottom: '10px' }}>
                    <h4 style={{ fontSize: '16px' }}>
                        <span style={{ color: 'blue', fontWeight: 'bold' }}>{durationAndSpeaker}</span>
                        <span style={{ fontWeight: 'bold', marginLeft: '10px' }}>{text}</span>
                    </h4>
                </div>
            );
        });
    };    
    
    const renderVideoTranscription = (data) => {
        if (!Array.isArray(data) || data.length === 0) {
            return <p>Error: No transcription data available or the data format is incorrect.</p>;
        }
    
        return data.map((line, index) => {
            // Remove prefix like "00: " if it exists
            let cleanedLine = line.replace(/^00:\s*/, '');
    
            // Find the first ": " and split only there
            const splitIndex = cleanedLine.indexOf(': ');
            let durationAndSpeaker = '';
            let text = '';
    
            if (splitIndex !== -1) {
                durationAndSpeaker = cleanedLine.substring(0, splitIndex);
                text = cleanedLine.substring(splitIndex + 2);
            } else {
                // Fallback in case there's no ": " separator
                durationAndSpeaker = cleanedLine;
                text = '[No transcription text available]';
            }
    
            return (
                <div key={index} style={{ marginBottom: '10px' }}>
                    <h4 style={{ fontSize: '16px' }}>
                        <span style={{ color: 'blue', fontWeight: 'bold' }}>{durationAndSpeaker}</span>
                        <span style={{ fontWeight: 'bold', marginLeft: '10px' }}>{text}</span>
                    </h4>
                </div>
            );
        });
    };    

    const downloadFile = () => {
        const currentTime = new Date().toLocaleString();
        const fileName = filePath.split('/').pop(); // Get file name
    
        // Collect transcription data with timestamp
        let transcriptionContent = '';
    
        // Render audio transcription with timestamps
        if (fileType === 'audio' && transcriptionData) {
            transcriptionContent = transcriptionData.map((line) => {
                const [timestamp, text] = line.split(" = ");
                return `${timestamp}: ${text}`;
            }).join("\n");
        }
        
        // Render video transcription with timestamps
        else if (fileType === 'video' && transcriptionData) {
            transcriptionContent = transcriptionData.map((line) => {
                const [timestamp, text] = line.split(" = ");
                return `${timestamp}: ${text}`;
            }).join("\n");
        }
    
        // If no transcription data, show an error
        if (!transcriptionContent) {
            alert("No transcription data available for download.");
            return;
        }
    
        // Combine file name and the transcription data into the content
        const content = `File Name: ${fileName}\nGroup Name: ${groupName}\nDownloaded at: ${currentTime}\n\nTranscription:\n${transcriptionContent}`;
    
        // Create a Blob with the content
        const blob = new Blob([content], { type: 'text/plain' });
    
        // Create an object URL for the Blob
        const url = URL.createObjectURL(blob);
    
        // Create an <a> element to trigger the download
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileName}_${groupName}.txt`;  // File name for download
    
        // Trigger the download
        document.body.appendChild(link);
        link.click();
    
        // Cleanup the link after download
        document.body.removeChild(link);
        URL.revokeObjectURL(url); // Free up memory used by the URL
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
    
                        {/* Navigation Menu */}
                        <div className={`nav-links ${menuOpen ? 'open' : ''}`}></div>
                        <button className="btn profile" onClick={handleProfileClick}>{name}</button>
                        <button className="btn logout" onClick={handleLogout}>Log Out</button>
                    </div>
    
                    <div>
                        <button className='funcNav'>Transcribe</button>
                        <button className='funcNav' onClick={handleSummary}>Summary</button>
                        <button className='funcNav' onClick={handleHistory}>View History</button>
                        <button
                            className='funcNav'
                            onClick={() => setMenuOpen(!menuOpen)}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: 'darkviolet',
                                fontSize: '22px',
                                marginLeft: '10px',
                                padding: '10px',
                                transition: 'transform 0.3s ease-in-out'
                            }}
                        >
                            ☰
                        </button>
                        {menuOpen && (
                            <div
                                style={{
                                    position: 'absolute',
                                    top: '100%',
                                    right: '0',
                                    background: '#BFB9FA',
                                    boxShadow: '0px 4px 4px rgba(0,0,0,0.1)',
                                    padding: '10px',
                                    zIndex: '10'
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'flex-start',
                                        gap: '5px'
                                    }}
                                >
                                    <button
                                        onClick={downloadFile}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            color: 'black',
                                            textAlign: 'left'
                                        }}
                                    >
                                        Download
                                    </button>
                                    <button
                    onClick={handleSummary} // Trigger navigation to SummaryList
                    style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'black',
                        textAlign: 'left'
                    }}
                >
                    Summary
                </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </nav>
            <div className="container mt-4">
                <h3 className="mb-4">Transcription Results</h3>
                {loading ? (
                    <div className='loading-indicator' style={{ textAlign: 'center' }}>
                        <h2 style={{ color: '#6A0DAD' }}>{loadingMessage}</h2>
                        <img src={loadingGif} alt='Loading...' style={{ display: 'block', margin: '0 auto' }} />
                    </div>
                ) : transcriptionData ? (
                    <div className='results-page'>
                        <p><strong>Group Name:</strong> {groupName}</p>
                        <p><strong>File Name:</strong> {filePath}</p>
                        <p><strong>File Type:</strong> {fileType}</p>
                        <br />
                        {fileType === 'pptx' ? renderPptxTranscription(transcriptionData) :
                         fileType === 'docx' ? renderDocxTranscription(transcriptionData) :
                         fileType === 'audio' ? renderAudioTranscription(transcriptionData.transcription):
                         fileType === 'video' ? renderVideoTranscription(transcriptionData) :
                            <pre>{JSON.stringify(transcriptionData, null, 2)}</pre>
                        }
                    </div>
                ) : (
                    <table className="table">
                        <thead className='title'>
                            <tr>
                                <th>File Name</th>
                            </tr>
                        </thead>
                        <tbody>
                            {history.map((record) => (
                                <tr
                                    key={record.id}
                                    onClick={() => handleFileClick(record.file_path, record.group_name)}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <td>
                                        <div className="file-name font-weight-bold">{record.file_name}</div>
                                        <div className="file-path grpPath">
                                            {record.group_name.split('_').slice(1).join(' ')} &rarr; {record.file_name}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );    
}

export default FileHistory;
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import { BiBell } from "react-icons/bi";
import Notification from './Notification';

function FileHistory() {
    const [history, setHistory] = useState([]);
    const navigate = useNavigate();
    const [userId, setUserId] = useState(null);
    const [name, setName] = useState(''); 
    const [showModal, setShowModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);const [searchKeyword, setSearchKeyword] = useState(''); // To store search keyword
    const [filteredResults, setFilteredResults] = useState([]); // To store filtered results
    const [showFullText, setShowFullText] = useState(false); 
    const [showFullSummary, setShowFullSummary] = useState(false); 
    const [filteredSummary, setFilteredSummary] = useState(false); 
    const [errorMessage, setErrorMessage] = useState('');
    const [open, setOpen] = useState(false); 

    const dummyTranscription = {
        filename: 'Audio_1.mp3',
        transcription: [
            'Welcome to the Skills360 Podcast.',
            'Today, we’re discussing managing virtual teams.',
            'The COVID-19 pandemic has transformed how and where we work and now companies are deciding whether to return to the office or adopt a hybrid approach.',
            'While some thrive in remote work, others may feel isolated, requiring an individualized approach.',
            'Regular meetings and ground rules for communication are also essential.',
            'Managing virtual teams takes more than just business, it involves connection',
            'and adaptation to different communication preferences. Effective communication is vital for avoiding misunderstandings.'
        ]
    };
    
    const dummySummary = {
        summary: {
            title: 'Business Podcast',
            action_items: [
                'In this podcast, Tim Simmons discusses the challenges and strategies for managing virtual teams.',
                'A shift accelerated by the COVID-19 pandemic.',
                'Regular virtual meetings are vital for maintaining team connection and communication.',
                'Informal opportunities like icebreakers or virtual happy hours can help build relationships.'
            ]
        }
    };
    
    // Toggle full transcription view
    const handleReadMore = () => {
        setShowFullText(!showFullText);
    };
    
    // Toggle full summary view
    const handleReadMoreSummary = () => {
        setShowFullSummary(!showFullSummary);
    };

    useEffect(() => {
        const userId = sessionStorage.getItem('userId');
        if (userId) {
            // Fetch the user's file access history
            axios.get(`http://localhost:8081/file-history/${userId}`)
                .then(response => {
                    setHistory(response.data); // Assuming response contains an array of file history
                })
                .catch(err => {
                    console.error('Error fetching file history:', err);
                });
        }
    }, []);

    const handleSearch = () => {
        if (!searchKeyword.trim()) {
            alert('Please enter a keyword to search.');
            return;
        }
    
        // Search for transcription
        const transcriptionResults = dummyTranscription.transcription.filter(line =>
            line.toLowerCase().includes(searchKeyword.toLowerCase())
        );
        setFilteredResults(transcriptionResults);
    
        // Search for summary
        const summaryResults = dummySummary.summary.action_items.filter(item =>
            item.toLowerCase().includes(searchKeyword.toLowerCase())
        );
        setFilteredSummary(summaryResults);
    
        // Set error message if no results found
        if (transcriptionResults.length === 0 && summaryResults.length === 0) {
            setErrorMessage('Sorry, we could not find anything based on your keywords.');
        } else {
            setErrorMessage('');
        }
    };

    useEffect(() => {
        const userId = sessionStorage.getItem('userId');
        if (userId) {
            setUserId(userId);
        } else {
            window.location.href = '/login';  
        }
    }, []);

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
        const confirmation = window.confirm("Are you sure want to logout?");
        if(confirmation) {
            alert("You will be logged out of your account!")
            sessionStorage.removeItem('userId');
            sessionStorage.removeItem('userEmail');
            window.location.href = '/login';  // Redirect to login page
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
    
        // Reset time components to compare dates only
        const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const nowOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
        // Calculate the difference in days
        const diffTime = nowOnly - dateOnly;
        const diffDays = diffTime / (1000 * 3600 * 24); // Difference in days
    
        // If the date is today
        if (diffDays === 0) {
            return `Today, ${date.toLocaleTimeString()}`;
        }
    
        // If the date is yesterday
        if (diffDays === 1) {
            return `Yesterday, ${date.toLocaleTimeString()}`;
        }
    
        // Otherwise, return the formatted date (12 Nov 2024, 21:44:00)
        return `${date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${date.toLocaleTimeString()}`;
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
            return 'word';
        } else {
            return 'unknown';
        }
    };

    const handleFileClick = async (filePath, groupName) => {
        const fileName = filePath.split('/').pop();
        const fileType = getFileType(fileName);
        setSelectedFile({ filePath: fileName, fileType });
        setShowModal(true); 
      
        if (!groupName) {
          alert('Group name is missing or undefined.');
          return;
        }
      
        try {
            const response = await axios.get('http://localhost:8081/get-group-id', {
                params: { groupName }
            });
            
          const groupId = response.data.groupId;  // Extract the groupId from the response
        
          if (userId) {
            const trackFileAccess = async () => {
              try {
                const accessResponse = await axios.post('http://localhost:8081/track-file-access', {
                  userId,
                  fileName: fileName,
                  groupName: groupId,  
                  filePath: filePath
                });
                console.log('File access tracked:', accessResponse.data); // Log the response for confirmation
              } catch (error) {
                console.error('Error tracking file access:', error);
              }
            };            
            trackFileAccess();
          }
      
        } catch (error) {
          console.error('Error fetching groupId:', error);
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

    return (
        <div className='background'>
            <nav className="navbar navbar-expand-lg">
                <div className="container-fluid d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center"> 
                    <button style={{backgroundColor:'transparent'}} onClick={handleHomepage} className='logoName'> 
                    <p className='logo'>E</p>
                    <p className='name'>EaseMin</p>
                    </button>
                    
                    <div style={{ width: '30px'}}></div>
                    <button className="btn profile" onClick={handleProfileClick}>{name}</button>
                    <button className="btn logout" onClick={handleLogout}>Log Out</button>
                </div>

                {/* Right Section with Function Buttons */}
                <div>
                    <button onClick={handleTranscribe} className='funcNav'>Transcribe</button>
                    <button onClick={handleSummary}className='funcNav'>Summary</button>
                    <button onClick={handleHistory} className='funcNav'>View History</button>
                    <button className="notification" onClick={() => setOpen(!open)}>
                        <BiBell size={25} />
                    </button>

                    <Notification userId={userId} open={open} setOpen={setOpen} />
                </div>
                </div>
            </nav>
            <div className="container mt-4">
                <h3 className="mb-4">File Access History</h3>
                {history.length === 0 ? (
                    <div className="alert alert-info">
                        <p>You have not viewed any files at this time. Therefore, no history data is available!</p>
                    </div>
                ) : (
                    <table className="table">
                        <thead className='title'>
                            <tr>
                                <th>File Name</th>
                                <th>Last Viewed</th>
                            </tr>
                        </thead>
                        <tbody>
                            {history.map((record) => (
                                <tr key={record.id} onClick={() => handleFileClick(record.file_path, record.group_name)}>
                                    <td>
                                        <div className="file-name font-weight-bold">
                                            {record.file_name.split('-').slice(1).join('-')}
                                        </div>
                                        <div className="file-path grpPath">{record.group_name.split('_').slice(1).join(' ')} &rarr; {record.file_name.split('-').slice(1).join('-')}</div>
                                    </td>
                                    <td className="last-viewed">
                                        {formatDate(record.accessed_at)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
             )}

            <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Search transcription or summary"
            style={{
            padding: '10px',
            fontSize: '16px',
            width: '1198px',
            borderRadius: '5px',
            border: '1px solid #ccc',
            marginRight: '10px',
            }}    
        />
        <button onClick={handleSearch}
            style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#007BFF',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            }}>
            Search
        </button>

        {/* Display error message if no results found */}
        {errorMessage && <div style={{ color: 'red', marginTop: '10px' }}>{errorMessage}</div>}

        {/* Display filtered transcription */}
        {filteredResults.length > 0 && (
            <div>
            <h3>Filtered Transcription for {dummyTranscription.filename}</h3>
            <div className="content-box">
                {filteredResults.slice(0, showFullText ? undefined : 3).map((line, index) => (
                <p key={index}>{line}</p>
                ))}
            </div>
            <button class="lessMore" onClick={handleReadMore}>
                {showFullText ? 'Show Less' : 'Read More'}
            </button>
            </div>
        )}

        {/* Display filtered summary */}
        {filteredSummary.length > 0 && (
            <div>
            <h3>{dummySummary.summary.title}</h3>
            <div className="content-box">
                {filteredSummary.slice(0, showFullSummary ? undefined : 3).map((item, index) => (
                <p key={index}>{item}</p>
                ))}
            </div>
            <button class="lessMore" onClick={handleReadMoreSummary}>
                {showFullSummary ? 'Show Less' : 'Read More'}
            </button>
            </div>
        )}

        <style jsx>{`
            .content-box {
            background-color: #f0f0f0;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 15px;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
            }

            button {
            background-color: #007bff;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 5px;
            cursor: pointer;
            font-size: 16px;
            margin-top: 10px;
            }

            .lessMore:hover {
            background-color: #0056b3;
            }
        `}</style>
      <div>             
      </div>
    </div>
            
            <Modal
                show={showModal}
                onHide={() => {
                    setShowModal(false);  // Close the modal
                    window.location.reload();  // Refresh the page
                }}
            >
                <Modal.Header closeButton>
                    <Modal.Title>File Content</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {renderFileContent()} {/* Render the file content in modal */}
                </Modal.Body>
            </Modal>
        </div>
    );
}

export default FileHistory;

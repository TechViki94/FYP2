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
    const [selectedFile, setSelectedFile] = useState(null);
    const [transcriptionData, setTranscriptionData] = useState([]); // Stores transcription
    const [searchKeyword, setSearchKeyword] = useState(""); // Search input
    const [filteredResults, setFilteredResults] = useState([]); // Filtered transcription
    const [filteredSummary, setFilteredSummary] = useState([]); // Filtered summary
    const [errorMessage, setErrorMessage] = useState(""); // Error message
    const [showFullText, setShowFullText] = useState(false); // Show more/less text
    const [showFullSummary, setShowFullSummary] = useState(false); // Show more/less summary
    const [open, setOpen] = useState(false); 
    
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

    const handleSearch = async () => {
        const trimmedKeyword = searchKeyword.trim();
    
        if (!trimmedKeyword) {
            setErrorMessage('Please enter a keyword to search.');
            return;
        }
    
        try {
            const response = await axios.get(`http://localhost:8081/search`, {
                params: { keyword: trimmedKeyword }
            });
    
            if (response.data) {
                // Set both transcription and summary results
                setFilteredResults(response.data.transcription || []);
                setFilteredSummary(response.data.summary || []);
                setErrorMessage('');
            } else {
                setErrorMessage('No results found');
                setFilteredResults([]);
                setFilteredSummary([]);
            }
        } catch (error) {
            console.error('Search error:', error);
            setErrorMessage(error.response?.data?.error || 'Failed to fetch results');
            setFilteredResults([]);
            setFilteredSummary([]);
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
        alert("We apologize for the inconvenience. The transcribe page is currently unavailable.")
        window.history.back();
    }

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

    const handleShowMore = (file_id) => {
  console.log('Navigating to /meeting-logs with file_id:', file_id);
  if (file_id) {
    navigate(`/meeting-logs/${file_id}`);  // Navigate to FullSummary.js page
  } else {
    console.error('Invalid file_id');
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
        const normalizedFilePath = filePath.replace(/\\/g, '/');
        const fileName = normalizedFilePath.split('/').pop();
        const fileType = getFileType(fileName);
    
        setSelectedFile({ filePath: fileName, fileType });
        setShowModal(true);
    
        if (!groupName) {
            alert('Group name is missing.');
            return;
        }
    
        try {
            console.log('Fetching groupId for:', groupName);
            const response = await axios.get('http://localhost:8081/get-group-id', { params: { groupName } });
    
            if (!response.data?.groupId) {
                throw new Error('groupId not found in response');
            }
    
            const groupId = response.data.groupId;
            console.log('Fetched groupId:', groupId);
    
            if (!userId) {
                console.error('userId is missing');
                alert('User ID is missing.');
                return;
            }
    
            const payload = { userId, fileName, groupName: groupId, filePath: normalizedFilePath };
            console.log('Sending file access tracking:', payload);
    
            const accessResponse = await axios.post('http://localhost:8081/track-file-access', payload);
            console.log('File access tracked successfully:', accessResponse.data);
        
        } catch (error) {
            console.error('Error:', error);
            alert(`Error: ${error.response?.data?.message || error.message || 'Unknown error'}`);
        }
    };    

    // Combined highlight function (safe version)
const HighlightedText = ({ text, keyword }) => {
    if (!text || !keyword) return text;
    
    const parts = text.split(new RegExp(`(${keyword})`, 'gi'));
    return (
      <>
        {parts.map((part, i) => 
          part.toLowerCase() === keyword.toLowerCase() ? (
            <span key={i} style={{ color: 'red', fontWeight: 'bold' }}>{part}</span>
          ) : (
            part
          )
        )}
      </>
    );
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
                <button 
                  style={{ backgroundColor: 'transparent' }} 
                  onClick={handleHomepage} 
                  className='logoName'
                > 
                  <p className='logo'>E</p>
                  <p className='name'>EaseMin</p>
                </button>
      
                <div style={{ width: '30px' }}></div>
                <button className="btn profile" onClick={handleProfileClick}>{name}</button>
                <button className="btn logout" onClick={handleLogout}>Log Out</button>
              </div>
      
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
                        <div className="file-path grpPath">
                          {record.group_name.split('_').slice(1).join(' ')} &rarr; 
                          {record.file_name.split('-').slice(1).join('-')}
                        </div>
                      </td>
                      <td className="last-viewed">
                        {formatDate(record.accessed_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
      
            {/* Search Box */}
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Search transcription or summary for keywords"
              style={{
                padding: '10px',
                fontSize: '16px',
                width: '100%',
                maxWidth: '1200px',
                borderRadius: '5px',
                border: '1px solid #ccc',
                marginBottom: '10px',
              }}    
            />
      
            {/* Search Button */}
            <button onClick={handleSearch} className="search-btn">Search</button>
      
            {/* Error Message */}
            {errorMessage && <div className="error-msg">{errorMessage}</div>}
      
            {/* Combined results section */}
            <div className="content-box">
              {/* Transcription results */}
              {filteredResults.length > 0 && (
                <div className="mb-4">
                  <h5>Found in Transcriptions:</h5>
                  <ul className="list-unstyled">
                    {filteredResults.slice(0, showFullText ? undefined : 3).map((line, index) => (
                      <li key={`trans-${index}`} className="mb-2">
                        <HighlightedText text={line} keyword={searchKeyword} />
                      </li>
                    ))}
                  </ul>
                  {filteredResults.length > 3 && (
                    <button 
                      className="btn btn-sm btn-link p-0"
                      onClick={() => setShowFullText(!showFullText)}
                    >
                      {showFullText ? 'Show Less Transcripts' : 'Show More Transcripts'}
                    </button>
                  )}
                </div>
              )}
      
              {/* Summary results */}
{filteredSummary.length > 0 && (
  <div>
    <h5>Found in Summaries:</h5>
    <ul className="list-unstyled">
      {filteredSummary.slice(0, showFullSummary ? undefined : 3).map((item, index) => (
        <li key={`summ-${index}`} className="mb-2">
          <HighlightedText text={item.line} keyword={searchKeyword} />
        </li>
      ))}
    </ul>
    {filteredSummary.length > 3 && (
      <button 
        className="btn btn-sm btn-link p-0"
        onClick={() => handleShowMore(filteredSummary[0].file_id)} // ✅ this now works
      >
        {showFullSummary ? 'Show Less Summaries' : 'Show More Summaries'}
      </button>
    )}
  </div>
)}
</div>
      
            {/* Modal */}
            <Modal
              show={showModal}
              onHide={() => {
                setShowModal(false);
                window.location.reload(); // Refresh the page
              }}
            >
              <Modal.Header closeButton>
                <Modal.Title>File Content</Modal.Title>
              </Modal.Header>
              <Modal.Body>{renderFileContent()}</Modal.Body>
            </Modal>
      
            {/* CSS Styling */}
            <style jsx>{`
              .content-box {
                background-color: #f0f0f0;
                padding: 20px;
                border-radius: 8px;
                margin-bottom: 15px;
                box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
              }
      
              .search-btn, .lessMore {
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
      
              .error-msg {
                color: red;
                margin-top: 10px;
              }
            `}</style>
          </div>
        </div>
      );
}    

export default FileHistory;
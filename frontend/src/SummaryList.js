import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "./SummaryList.css"; 
import { BiBell } from "react-icons/bi";
import Notification from './Notification';

const SummaryList = () => {
    const [files, setFiles] = useState([]);
    const [userId, setUserId] = useState(null);
    const [name, setName] = useState(""); // Store user name
    const navigate = useNavigate(); // Use navigate for routing
    const [notification, setNotification] = useState('');
    const [userName, setUserName] = useState(''); 
    const [groups, setGroups] = useState([]); 
    const [users, setUsers] = useState([]); 
    const [fileId, setFileId] = useState("");
    const [output, setOutput] = useState("");
    const [filesWithMinutes, setFilesWithMinutes] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false); 
    const [open, setOpen] = useState(false); 

  useEffect(() => {
          const userId = sessionStorage.getItem('userId');
          if (userId) {
              setUserId(userId);
              fetchGroups(userId);
              fetchUsers();
          } else {
              setNotification('User not logged in.');
              window.location.href = '/login';  
          }
      }, []);

  useEffect(() => {
    if (userId) {
      axios
        .get(`http://localhost:8081/files-with-minutes?userId=${userId}`)
        .then((response) => setFilesWithMinutes(response.data))
        .catch((error) => console.error("Error fetching files:", error));
    }
  }, [userId]);

    useEffect(() => {
        // If userId exists, fetch user data from the backend
        if (userId) {
            const fetchUserData = async () => {
                try {
                    // Sending GET request to the backend API with userId as a query parameter
                    const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
                    if (response.data && response.data.name) {
                        setUserName(response.data.name); // Set the username in the state
                    }
                } catch (error) {
                    console.error("Error fetching user data:", error);
                }
            };
            
            fetchUserData();
        }
    }, [userId]); // Runs when userId changes

    async function fetchGroups(userId) {
        try {
            const response = await axios.get(`http://localhost:8081/groups/${userId}`);
            setGroups(response.data);
        } catch (err) {
            console.error('Error fetching groups:', err);
            setNotification('Error fetching groups.');
        }
    }

    // Fetch all users to add as members (for admin only)
    async function fetchUsers() {
        try {
            const response = await axios.get('http://localhost:8081/users');
            setUsers(response.data);
        } catch (err) {
            console.error('Error fetching users:', err);
            setNotification('Error fetching users.');
        }
    }
  const handleProfileClick = () => {
    navigate('/profile'); 
  };

  const handleHomepage = () => {
    navigate('/GroupForm');  
  };

  const handleHistory = () => {
    navigate('/history');
  };

  const handleTranscribe = () => {
    navigate('/transcribe');
  };

  const handleSummary = () => {
    navigate('/SummaryList');
  };

  const handleLogout = () => {
    const confirmation = window.confirm("Are you sure you want to log out?");
    if (confirmation) {
      alert("You will be logged out of your account!");
      sessionStorage.removeItem('userId');
      sessionStorage.removeItem('userEmail');
      window.location.href = '/login';  // Redirect to login page
    }
  };

  useEffect(() => {
    const fetchFiles = async () => {
      try {
        const response = await axios.get(`http://localhost:8081/get-files?user_id=${userId}`);
        setFiles(response.data);
      } catch (error) {
        console.error("Error fetching files:", error);
      }
    };
  
    if (userId) fetchFiles();
  }, [userId]);  // Ensure this updates when userId changes
  
  const runPythonScript = async () => {
    if (!fileId) {
      setOutput("Please select a file.");
      return;
    }

    setIsProcessing(true); // Disable button

    try {
      const response = await axios.get(`http://localhost:8081/run-python?file_id=${fileId}`);
      const minutesResponse = await axios.get(`http://localhost:8081/get-minutes-id?file_id=${fileId}`);
      const minutesId = minutesResponse.data.minutes_id;

        if (!minutesId) {
            alert("Minutes not found for this file.");
            return;
        }

        // Show success alert
        alert("You have successfully summarized the file.");

        // Navigate to the summary page using the minutes ID
        navigate(`/meeting-minutes/${minutesId}`);
    } catch (error) {
      console.error("Axios Error:", error.response?.data?.output || error.message);
      alert(`Error executing script: ${error.response?.data?.output || error.message}`);
    } 

    setIsProcessing(false);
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
            <button className="btn profile" onClick={handleProfileClick}>{userName}</button>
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
        
      <div className="Dropdowncontainer">        
        <div className="dropdown-container">
          {/* Label */}
          <label className="dropdown-label">
            Select this file:
          </label>

          {/* Dropdown */}
          <div className="dropdown-wrapper">

            <select
              value={fileId}
              onChange={(e) => setFileId(e.target.value)}
              className="dropdown-list"
            >
              <option value="">Select a file</option>
              {files.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.name.replace(/^\d+-/, '')}
                </option>
              ))}
            </select>
          </div>

          {/* Button */}
          <button onClick={runPythonScript} className="dropdown-button" disabled={isProcessing}>
              {isProcessing ? "Processing..." : "Summary Minutes"}
          </button>

        </div>

        {output && (
          <pre className="output-display">
            {output}
          </pre>
        )}


      </div>
      <div className="container mt-4">
        <h1 className="mb-4">Meeting Summaries</h1>
        {filesWithMinutes.length === 0 ? (
          <p className="text-muted text-center">No meeting summaries available.</p>
        ) : (
          <table className="table table-hover shadow-sm">
            <thead>
              <tr>
                <th className="column-1">File Name</th>
                <th className="column-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {filesWithMinutes.map((file) => (
                <tr key={file.minutes_id}>
                  <td className="column-1">
                    <div className="file-name font-weight-bold">
                      {file.file_name.substring(file.file_name.indexOf("-") + 1)}
                    </div>
                    <div className="file-path grpPath">
                      {file.group_name.split("_").pop()} &rarr;{" "}
                      {file.file_name.substring(file.file_name.indexOf("-") + 1)}
                    </div>
                  </td>
                  <td className="column-3 text-center">
                    <Link
                      to={`/meeting-minutes/${file.minutes_id}`}
                      className="btn btn-primary btn-sm"
                    >
                      View Summary
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default SummaryList;

import React, { useState, useEffect } from "react";
import axios from "axios";

const MeetingSummary = () => {
  const [fileId, setFileId] = useState("");
  const [files, setFiles] = useState([]); 
  const [output, setOutput] = useState("");
  const [userId, setUserId] = useState(null);
  const [notification, setNotification] = useState('');
  const [userName, setUserName] = useState(''); 
  const [groups, setGroups] = useState([]); 
  const [users, setUsers] = useState([]); 
  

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

  // Fetch available files when component loads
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

  const runPythonScript = async () => {
    if (!fileId) {
      setOutput("Please select a file.");
      return;
    }

    try {
      const response = await axios.get(`http://localhost:8081/run-python?file_id=${fileId}`);
      setOutput(response.data.output);
    } catch (error) {
      console.error("Axios Error:", error.response?.data?.output || error.message);
      setOutput(`Error executing script: ${error.response?.data?.output || error.message}`);
    }
  };

  return (
    <div>
      <h1>Run Python Script</h1>
      <select value={fileId} onChange={(e) => setFileId(e.target.value)}>
        <option value="">Select a file</option>
        {files.map((file) => (
          <option key={file.id} value={file.id}>
            {file.name}
          </option>
        ))}
      </select>
      <button onClick={runPythonScript}>Run Script</button>
      <pre>{output}</pre>
    </div>
  );
};

export default MeetingSummary;

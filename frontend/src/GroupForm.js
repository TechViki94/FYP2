import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import { Link } from 'react-router-dom';
import { BiBell } from "react-icons/bi";
import Notification from './Notification';

function GroupForm() {
    const [name, setName] = useState('');
    const [userId, setUserId] = useState(null);
    const [notification, setNotification] = useState('');
    const [groupId, setGroupId] = useState(null);
    const [memberEmail, setMemberEmail] = useState('');
    const [groups, setGroups] = useState([]); 
    const [users, setUsers] = useState([]); 
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [userName, setUserName] = useState(''); 
    const [groupMembers, setGroupMembers] = useState([]);  
    const [showMembersModal, setShowMembersModal] = useState(false); 
    const navigate = useNavigate();
    const [file, setFile] = useState(null);
    const [files, setFiles] = useState({});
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

    const handleHomepage = () => {
        window.location.href = '/GroupForm';  
    };

    const handleProfileClick = () => {
        navigate('/profile'); 
    };

    const handleHistory = () => {
        window.location.href = '/history';
    }

    const handleTranscribe = () => {
        alert('./Transcribe')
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

    // Fetch the groups that the user is a part of (including member roles)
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

    // Handle creating a new group
    async function handleSubmit(event) {
        event.preventDefault();
        if (!userId || !name.trim()) {
            setNotification('Group name and user ID are required.');
            return;
        }

        try {
            const groupName = `${userId}_${name}`;

            const checkResponse = await axios.post('http://localhost:8081/checkGroupName', { groupName, userId });
            
            if (checkResponse.data.exists) {
                setNotification('Group name already exists for this user.');
                return;
            }

            const response = await axios.post('http://localhost:8081/groups', { name: groupName, userId });
            setGroupId(response.data.groupId);
            setNotification('Group created successfully!');
            fetchGroups(userId); // Refresh groups list
        } catch (err) {
            console.error('Error creating group:', err);
            if (err.response && err.response.data && err.response.data.message) {
                setNotification(err.response.data.message); // Show the error message returned by the backend
            } else {
                setNotification('Error creating group.');
            }
        }
    }

    // Handle adding a member to the selected group by email
    async function handleAddMember(event) {
        event.preventDefault();
    
        // Validate email input
        if (!memberEmail.trim()) {
            setNotification('Please provide a valid email to add.');
            return;
        }
    
        try {
            // Find the user by email
            const user = users.find(user => user.email === memberEmail);
            if (!user) {
                setNotification('User not found.');
                return;
            }
    
            // Send POST request to add the member to the group
            const response = await axios.post('http://localhost:8081/addMemberToGroup', {
                groupId: selectedGroup,
                userId: user.id,
                role: 'member'
            });
    
            // Check for success response from backend
            if (response.status === 200) {
                setNotification('Member added successfully!');
                setMemberEmail(''); // Clear email input field
                fetchGroups(userId); // Refresh the groups list
            }
    
        } catch (err) {
            // Handle errors based on response status
            if (err.response) {
                if (err.response.status === 404) {
                    setNotification('User not found.');
                } else if (err.response.status === 400) {
                    setNotification('User is already a member of this group.');
                } else {
                    setNotification('Error adding member.');
                }
            } else {
                // General error handling if response is not available
                console.error('Error adding member:', err);
                setNotification('Error adding member.');
            }
        }
    }

    async function handleViewMembers(groupId) {
        try {
            const response = await axios.get(`http://localhost:8081/groups/${groupId}/members`);
            
            if (response.data && response.data.members) {
                setGroupMembers(response.data.members);
                setShowMembersModal(true); 
            }
        } catch (err) {
            console.error('Error fetching group members:', err);
            setNotification('Error fetching group members.');
        }
    }
    
    // Handle deleting a group
    async function handleDeleteGroup(groupId) {
        try {
            await axios.delete(`http://localhost:8081/groups/${groupId}`);
            setNotification('Group deleted successfully!');
            fetchGroups(userId); // Refresh groups list after deletion
        } catch (err) {
            console.error('Error deleting group:', err);
            setNotification('Error deleting group.');
        }
    }

    const handleDeleteMember = async (memberId,groupId) => {
        try {
            const response = await axios.delete(`http://localhost:8081/groups/${groupId}/members/${memberId}`);
            if (response.status === 200) {
                setGroupMembers(prevMembers => prevMembers.filter(member => member.id !== memberId));
                setNotification('Member deleted successfully!');
            } else {
                console.error('Failed to delete member');
                setNotification('Failed to delete member.');
            }
        } catch (error) {
            console.error('Error deleting member:', error);
            setNotification('Error deleting member',error);
        }
    };
    

    // Handle file change (selection)
    const handleFileChange = (event) => {
        setFile(event.target.files[0]);
    };
    
    // Handle file upload
    const handleFileUpload = async (event, groupId) => {
        event.preventDefault();
        if (!file) {
        alert('Please choose a file to upload.');
        return;
        }
    
        const formData = new FormData();
        formData.append('file', file);
        formData.append('userId', userId);  // Assuming userId is available from the app state or context
        formData.append('groupId', groupId);
    
        try {
        const response = await axios.post('http://localhost:8081/uploads', formData, {
            headers: {
            'Content-Type': 'multipart/form-data',
            },
        });
    
        if (response.data.success) {
            alert('File uploaded successfully!');
            fetchFiles(groupId);  // Reload the files for the group
        } else {
            alert('Error uploading file.');
        }
        } catch (error) {
        console.error('Error uploading file:', error);
        alert('Error uploading file.');
        }
    };  

        const fetchFiles = (groupId) => {
            axios.get(`http://localhost:8081/files/${groupId}`)
                .then((response) => {
                    setFiles(prevFiles => ({
                        ...prevFiles,
                        [groupId]: response.data,
                    }));
                })
                .catch((error) => {
                    console.error('Error fetching files:', error);
                });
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
                    <button className="btn profile" onClick={handleProfileClick}>{userName}</button>
                    <button className="btn logout" onClick={handleLogout}>Log Out</button>
                </div>

                {/* Right Section with Function Buttons */}
                <div>
                    <button className='funcNav' onClick={() => navigate('/transcribe')}>Transcribe</button>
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
                <h2>Create a New Group</h2>
                {notification && <div className="alert alert-info">{notification}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label htmlFor="name" className="form-label">Group Name</label>
                        <input
                            type="text"
                            className="form-control"
                            id="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="btn btn-primary">Create Group</button>
                </form>
                
                <br />
                <h3>List of Groups</h3>
                
                <table className="table">
                    <thead>
                        <tr>
                            <th className="column-1">Group Name</th>
                            <th className="column-2">Role</th>
                            <th className="column-3">Upload file</th>
                            <th className="column-4"></th>
                        </tr>
                    </thead>
                    <tbody>
                        {groups.map(group => (
                            <tr key={group.id}>
                                <td className="column-1">
                                     <Link to={`/groups/${group.id}/files`}>
                                        {group.group_name.split('_').slice(1).join(' ')}
                                    </Link>
                                </td>
                                <td className="column-2">{group.role}</td>
                                <td className="column-3">
                                    {/* File Upload Section */}
                                    {!files[group.id] || files[group.id].length === 0 ? (
                                    // Before upload: Show the "No files uploaded yet" message and the input + upload button
                                    <>

                                        <input type="file" onChange={handleFileChange} />
                                        <button
                                        onClick={(event) => handleFileUpload(event, group.id)}
                                        className="btn btn-success"
                                        >
                                        Upload File
                                        </button>
                                    </>
                                    ) : (
                                    // After upload: Show the uploaded files and hide the input + upload button
                                    <ul>
                                        {files[group.id].map((file, index) => (
                                        <li key={index}>
                                            <a
                                            href={`http://localhost:8081/uploads/${file.file_name}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            >
                                            {file.file_name}
                                            </a>
                                        </li>
                                        ))}
                                    </ul>
                                    )}
                                </td>
                                <td className="column-4">
                                    {group.role !== 'member' && (
                                        <div className="dropdown">
                                            <button 
                                                className="btn " 
                                                id={`dropdownMenuButton-${group.id}`} 
                                                data-bs-toggle="dropdown" 
                                                aria-expanded="false">
                                                <span class="dots-container">
                                                    <span class="dot"></span>
                                                    <span class="dot"></span>
                                                    <span class="dot"></span>
                                                </span>                                       
                                            </button>
                                            <ul className="dropdown-menu" aria-labelledby={`dropdownMenuButton-${group.id}`}>
                                                <li>
                                                    <button className="dropdown-item" onClick={() => setSelectedGroup(group.id)}>
                                                        Add Member
                                                    </button>
                                                </li>
                                                <li>
                                                    <button className="dropdown-item" onClick={() => handleViewMembers(group.id)}>
                                                        View Member
                                                    </button>
                                                </li>
                                                <li>
                                                    <button className="dropdown-item text-danger" onClick={() => handleDeleteGroup(group.id)}>
                                                        Delete Group
                                                    </button>
                                                </li>
                                            </ul>
                                        </div>
                                    )}
                                    </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {selectedGroup && (
                    <div className="mt-5">
                        <h3>Add a Member to the Group</h3>
                        <form onSubmit={handleAddMember}>
                            <div className="mb-3">
                                <label htmlFor="memberEmail" className="form-label">Enter Member's Email</label>
                                <input
                                    type="email"
                                    className="form-control"
                                    id="memberEmail"
                                    value={memberEmail}
                                    onChange={(e) => setMemberEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <button type="submit" className="btn btn-success">Add Member</button>
                        </form>
                    </div>
                )}
                {showMembersModal && (
                    <div className="modal show" style={{ display: 'block' }} onClick={() => setShowMembersModal(false)}>
                        <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">Group Members</h5>
                                    <button type="button" className="btn-close" onClick={() => setShowMembersModal(false)}></button>
                                </div>
                                <div className="modal-body">
                                    <ul className="list-group">
                                        {groupMembers.map(member => (
                                            <li key={member.id} className="list-group-item d-flex justify-content-between align-items-center">
                                                {member.member_name} - {member.member_email} - {member.member_role}
                                                {/* Only render the delete button if the role is not admin */}
                                                {member.member_role !== 'admin' && (
                                                    <button
                                                        className="btn btn-danger btn-sm"
                                                        onClick={() => handleDeleteMember(member.member_id, member.groupId)}
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default GroupForm;

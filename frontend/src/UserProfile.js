import React, { useEffect, useState } from 'react';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import { useNavigate } from 'react-router-dom';
import Modal from 'react-bootstrap/Modal';
import Button from 'react-bootstrap/Button';
import { BiBell } from "react-icons/bi";
import Notification from './Notification';

function UserProfile() {
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newContactNumber, setNewContactNumber] = useState('');
  const [updateMessage, setUpdateMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [showModal, setShowModal] = useState(false); // For modal visibility
  const [currentPassword, setCurrentPassword] = useState(''); // For current password input
  const email = sessionStorage.getItem('userEmail');
  const [userId, setUserId] = useState(null);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); 

  const handleProfileClick = () => navigate('/profile');
  const handleHistory = () => navigate('/history');

  useEffect(() => {
    const userId = sessionStorage.getItem('userId');
    if (userId) setUserId(userId);
    else window.location.href = '/login';
  }, []);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const fetchUserProfile = async () => {
      try {
        const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
        if (response.data) {
          setUserProfile(response.data);
          setNewName(response.data.name);
          setNewContactNumber(response.data.contactNumber);
        }
        setLoading(false);
      } catch (error) {
        console.error("Error fetching user profile:", error);
        setLoading(false);
      }
    };

    fetchUserProfile();
  }, [userId]);

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (!newName.trim()) {
      setUpdateMessage("Name is required!");
      return;
    }

    if (newContactNumber.length < 10 || newContactNumber.length > 12) {
      setUpdateMessage("Please enter a valid contact number !");
      return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (newPassword && !passwordRegex.test(newPassword)) {
        setUpdateMessage("Password is too simple. Please include at least one uppercase letter, one number, and one special character.");
        return;
    }

    if (
      newName === userProfile.name &&
      newPassword === '' &&
      newContactNumber === userProfile.contactNumber
    ) {
      setUpdateMessage("No changes detected.");
      return;
    }

    if (newPassword) {
      setShowModal(true); // Trigger modal if the password field is filled
      return;
    }

    await submitUpdate(); // Directly submit update if no new password
  };

  const submitUpdate = async () => {
    try {
      const response = await axios.put('http://localhost:8081/profile/update', {
        userId,
        email,
        name: newName,
        password: newPassword,
        contactNumber: newContactNumber,
        currentPassword, // Include the current password for verification
      });

      if (response.status === 200) {
        setUpdateMessage("Your user profile has been updated.");
        setUserProfile({ ...userProfile, name: newName, contactNumber: newContactNumber });
        setNewPassword('');
        setCurrentPassword('');
        setIsEditing(false);
      } else {
        setUpdateMessage(response.data.error || "Error updating profile.");
      }
    } catch (error) {
        if (error.response && error.response.data && error.response.data.error) {
          setUpdateMessage(error.response.data.error);  
          setCurrentPassword('');
          setNewPassword('');
        } else {
          setUpdateMessage("Error updating profile.");
        }
    }
  };

  const handlePasswordChange = () => {
    if (!currentPassword) {
      setUpdateMessage("Current password is required.");
      return;
    }

    setShowModal(false); // Close modal after confirming
    submitUpdate(); // Proceed with the update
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

  const handleTranscribe = () => {
    navigate('/transcribe');
  };

  const handleSummary = () => {
    navigate('/SummaryList');
  }

  const handleHomepage = () => window.location.href = '/GroupForm';

  if (loading) return <div className="text-center">Loading...</div>;
  if (!userProfile) return <div className="text-center">No profile found</div>;

  return (
    <div className="background">
      {/* Navbar */}
      <nav className="navbar navbar-expand-lg">
        <div className="container-fluid d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center">
            <button style={{backgroundColor:'transparent'}} onClick={handleHomepage} className="logoName">
              <p className="logo">E</p>
              <p className="name">EaseMin</p>
            </button>
            <button className="btn profile" onClick={handleProfileClick}>{userProfile.name}</button>
            <button className="btn logout" onClick={handleLogout}>Log Out</button>
          </div>
          <div>
            <button onClick={handleTranscribe} className="funcNav">Transcribe</button>
            <button onClick={handleSummary} className="funcNav">Summary</button>
            <button onClick={handleHistory} className="funcNav">View History</button>
            <button className="notification" onClick={() => setOpen(!open)}>
                <BiBell size={25} />
            </button>

            <Notification userId={userId} open={open} setOpen={setOpen} />
          </div>
        </div>
      </nav>

      {/* Profile Section */}
      <div className="container mt-5">
        <div className="card mb-4">
          <div className="card-body">
            <p><strong>Email:</strong> {userProfile.email}</p>
            <p><strong>Name:</strong> {userProfile.name}</p>
            <p><strong>Contact Number:</strong> {userProfile.contactNumber}</p>
            <p><strong>ID:</strong> {userProfile.id}</p>

            <button
              className="btn btn-primary"
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? 'Cancel Edit' : 'Edit Profile'}
            </button>

            {isEditing && (
              <div className="mt-3 upPro">
                <h3>Update Profile</h3>
                <form onSubmit={handleUpdate}>
                  <div className="mb-3">
                    <label className="form-label">Name:</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">New Password:</label>
                    <input
                      type="password"
                      className="form-control"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Contact Number:</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newContactNumber}
                      onChange={(e) => setNewContactNumber(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-success">Update Profile</button>
                </form>
              </div>
            )}
            {updateMessage && <p className="mt-3 text-success">{updateMessage}</p>}
          </div>
        </div>
      </div>

      {/* Password Confirmation Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Enter Current Password</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form>
            <div className="mb-3">
              <label className="form-label">Current Password:</label>
              <input
                type="password"
                className="form-control"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
          </form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handlePasswordChange}>
            Confirm
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default UserProfile;

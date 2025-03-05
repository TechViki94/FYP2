import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    List,
    ListItem,
    ListItemText,
} from "@mui/material";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io("http://localhost:8082");

const Notification = ({ userId, open, setOpen }) => {
    const [notifications, setNotifications] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        if (!userId) return; // Ensure userId is valid before proceeding

        const fetchNotifications = async () => {
            try {
                const res = await axios.get(`http://localhost:8081/notifications/${userId}`);
                console.log("Fetched notifications:", res.data);
                setNotifications(res.data);
            } catch (err) {
                console.error("Error fetching notifications:", err);
            }
        };

        fetchNotifications();

        socket.emit("joinRoom", userId);
        socket.on("newNotification", (notification) => {
            setNotifications((prev) => [notification, ...prev]);
        });

        return () => {
            socket.off("newNotification");
        };
    }, [userId]);

    const handleNotificationClick = async (notificationId) => {
        console.log(`Notification clicked! ID: ${notificationId}`);
    
        try {
            // Mark as read
            await axios.put(`http://localhost:8081/notifications/read/${notificationId}`);
            setNotifications((prev) =>
                prev.map((n) => (n.id === notificationId ? { ...n, status: "read" } : n))
            );
    
            // Fetch groupId
            const response = await axios.get(`http://localhost:8081/notifications/details/${notificationId}`);
            console.log("Full API Response:", response.data); // Debugging log
    
            if (!response.data || !response.data.groupId) {
                alert("Group ID not found!");
                return;
            }
    
            const groupId = response.data.groupId;
            console.log(`Navigating to /groups/${groupId}/files`);
            navigate(`/groups/${groupId}/files`);
        } catch (error) {
            console.error("Error handling notification:", error);
            alert("An error occurred while processing the notification.");
        }
    };
    
    
    return (
        <Dialog open={open} onClose={() => setOpen(false)}>
            <DialogTitle>Notifications</DialogTitle>
            <DialogContent>
                {notifications.length === 0 ? (
                    <p>No notifications</p>
                ) : (
                    <List>
                        {notifications.map((n) => (
                            <ListItem
                                key={n.id}
                                onClick={() => handleNotificationClick(n.id)}
                                style={{
                                    backgroundColor: n.status === "unread" ? "#ffffff" : "#f0f0f0",
                                    cursor: "pointer",
                                }}
                            >
                                <ListItemText
                                    primary={
                                        <span>
                                            {n.status === "unread" && <b>• </b>}
                                            {n.message}
                                        </span>
                                    }
                                />
                            </ListItem>
                        ))}
                    </List>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default Notification;

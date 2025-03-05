const express = require("express");
const cors = require("cors");
const mysql = require("mysql");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const dotenv = require('dotenv');
const multer = require('multer'); // Import multer
const path = require("path");
const fs = require("fs"); // Import fs module here


dotenv.config(); // Load environment variables

const app = express();
app.use(express.json());
app.use(cors());

// Database connection
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "myapp"
});

// Configure Nodemailer
const transporter = nodemailer.createTransport({
    service: 'Gmail', // Use your email service
    auth: {
        user: 'xwkhor0713@gmail.com', // Your email from env variables
        pass: 'rure lsuv yxnm lrkz' // App password if 2FA is enabled
    },
    logger: true, // Enable logging
    debug: true // Enable debug output
});

// Root Route
app.get('/', (req, res) => {
    res.send('Welcome to the API!'); // Response for the root URL
});

// Helper functions
const sendOtpEmail = (to, otp) => {
    const mailOptions = {
        from: 'xwkhor0713@gmail.com',
        to,
        subject: 'Your OTP Code',
        text: `Your OTP code is: ${otp}`
    };

    return transporter.sendMail(mailOptions);
};

const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000); // Generate a 6-digit OTP
};

const otpExpirationTime = () => {
    return new Date(Date.now() + parseInt(1, 10) * 60 * 1000); // Dynamic expiration time (1 minute)
};

// Register Route
app.post('/register', async (req, res) => {
    const { email, password, confirmPassword, name, contactNumber } = req.body; 

    if (!email || !password || !name || !contactNumber) {
        return res.status(400).json({ error: "Email, password, name, and contact number are required." });
    } else if(password != confirmPassword){
        return res.status(400).json({ error: "The password is invalid because the password and confirm password do not match." });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const otp = generateOtp();
        const expiration = otpExpirationTime();

        const sql = "INSERT INTO users (email, password, name, contactNumber, verified, otp, otp_expiration) VALUES (?, ?, ?, ?, ?, ?, ?)";
        db.query(sql, [email, hashedPassword, name, contactNumber, false, otp, expiration], async (err) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ error: "Email already registered" });
                }
                return res.status(500).json({ error: "Error inserting user" });
            }
            await sendOtpEmail(email, otp);
            return res.status(201).json({ message: "User registered successfully. Please check your email for the OTP." });
        });
    } catch (error) {
        return res.status(500).json({ error: "Error hashing password" });
    }
});


// OTP Verification Route
app.post('/verify-otp', (req, res) => {
    const { otp } = req.body;

    if (!otp) {
        return res.status(400).json({ error: "OTP is required." });
    }

    const sql = "SELECT * FROM users WHERE otp = ?";
    db.query(sql, [otp], (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Database error" });
        }

        if (results.length === 0) {
            return res.status(401).json({ error: "Invalid OTP" }); 
        }

        const user = results[0];
        const currentTime = new Date();
        if (currentTime > new Date(user.otp_expiration)) {
            return res.status(401).json({ error: "Expired OTP", resendOtp: true }); 
        }

        const updateSql = "UPDATE users SET verified = ?, otp = ?, otp_expiration = ? WHERE email = ?";
        db.query(updateSql, [true, null, null, user.email], (err) => {
            if (err) {
                return res.status(500).json({ error: "Error verifying OTP" });
            }
            return res.status(200).json({ message: "Email verified successfully!" });
        });
    });
});

// Resend OTP Route
app.post('/resend-otp', (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ error: "Email is required." });
    }

    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Database error" });
        }

        if (results.length === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        const otp = generateOtp();
        const expiration = otpExpirationTime();

        // Update OTP and expiration
        const updateSql = "UPDATE users SET otp = ?, otp_expiration = ? WHERE email = ?";
        db.query(updateSql, [otp, expiration, email], async (err) => {
            if (err) {
                return res.status(500).json({ error: "Error updating OTP" });
            }

            // Send OTP email
            await sendOtpEmail(email, otp);
            return res.status(200).json({ message: "New OTP sent to your email.", otp_expiration: expiration });
        });
    });
});

// Login
app.post('/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required." });
    }

    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) return res.status(500).json({ error: "Database error" });

        if (results.length === 0) return res.status(401).json({ error: "Invalid credentials" });

        const user = results[0];
        if (!user.verified) {
            const currentTime = new Date();

            if (user.otp && new Date(user.otp_expiration) > currentTime) {
                return res.status(403).json({
                    error: "Email not verified. Please use the OTP already sent to your email.",
                    redirectTo: "/verify-otp"
                });
            } else {
                const otp = generateOtp();
                const expiration = otpExpirationTime();

                const updateSql = "UPDATE users SET otp = ?, otp_expiration = ? WHERE email = ?";
                db.query(updateSql, [otp, expiration, email], async (err) => {
                    if (err) return res.status(500).json({ error: "Error updating OTP" });
                });
            }
        } else {
            bcrypt.compare(password, user.password, (err, isMatch) => {
                if (err) return res.status(500).json({ error: "Error comparing passwords" });
                if (!isMatch) return res.status(401).json({ error: "Email or password is incorrect." });
                
                return res.status(200).json({ message: "Login successful", userId: user.id });
            });
        }
    });
});

app.get('/profile', (req, res) => {
    const { id } = req.query;
    console.log("Received userId:", id);  // Log the incoming userId for debugging
  
    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }
  
    const sql = "SELECT id, email, name, contactNumber FROM users WHERE id = ?";
    db.query(sql, [id], (err, results) => {
      if (err) {
        console.error("Error fetching user profile:", err);
        return res.status(500).json({ error: "Database error" });
      }
  
      if (results.length === 0) {
        console.log("No user found with id:", id); // Log if no user is found
        return res.status(404).json({ error: "No profile found" });
      }
  
      return res.status(200).json(results[0]);
    });
});

app.put('/profile/update', (req, res) => {
  const { userId, email, name, password, currentPassword, contactNumber } = req.body; // Get userId, email, name, password, currentPassword, and contactNumber from the request body

  if (!userId || !email) {
      console.error("User ID and email are required.");
      return res.status(400).json({ error: "User ID and email are required." });
  }

  // Log incoming request data for debugging
  console.log("Updating user profile for userId:", userId);
  console.log("Received data:", req.body);

  // Prepare the SQL query to retrieve the user's current data
  const getUserSql = "SELECT * FROM users WHERE id = ?";
  
  db.query(getUserSql, [userId], (err, results) => {
      if (err) {
          console.error("Database error while fetching user:", err);
          return res.status(500).json({ error: "Database error" });
      }

      if (results.length === 0) {
          console.log("No user found with id:", userId);
          return res.status(404).json({ error: "User not found." });
      }

      const user = results[0]; // Assuming only one user is returned

      // Check if the current password provided matches the stored password
      if (password && currentPassword) {
          const isPasswordMatch = bcrypt.compareSync(currentPassword, user.password);
          if (!isPasswordMatch) {
              console.log("Current password is incorrect.");
              return res.status(400).json({ error: "Current password is incorrect." });
          } else if (password == currentPassword) {
            console.log("New password cannot be the same as the current password.");
            return res.status(400).json({ error: "New password cannot be the same as the current password." });
        }

          console.log("Current password is correct. Proceeding to update password.");
      } else if (password) {
          console.log("Current password required to update password.");
          return res.status(400).json({ error: "Current password is required to update password." });
      }

      // Prepare the SQL query to update the user profile
      let sql = "UPDATE users SET name = ?";
      const params = [name]; // Start with the name parameter

      // Check if a new password is provided and hash it
      if (password) {
          console.log("New password provided. Hashing...");
          const hashedPassword = bcrypt.hashSync(password, 10);
          sql += ", password = ?"; // Add password to the update statement
          params.push(hashedPassword); // Add the hashed password to the params array
      }

      // Check if a new contact number is provided
      if (contactNumber) {
          console.log("New contact number provided:", contactNumber);
          sql += ", contactNumber = ?"; // Add contactNumber to the update statement
          params.push(contactNumber); // Add the contact number to the params array
      }

      // Add the WHERE clause for the userId
      sql += " WHERE id = ?";
      params.push(userId); // Add userId to the parameters

      // Log the final SQL query for debugging
      console.log("Final SQL query:", sql);
      console.log("Query parameters:", params);

      // Execute the SQL update query
      db.query(sql, params, (err, results) => {
          if (err) {
              console.error("Database error:", err); // Log the error for debugging
              return res.status(500).json({ error: "Database error" });
          }

          if (results.affectedRows === 0) {
              console.log("No user found with id:", userId); // Log if no user is found
              return res.status(404).json({ error: "User not found." });
          }

          console.log("User profile updated successfully for userId:", userId); // Log success for debugging
          return res.status(200).json({ message: "User profile updated successfully." }); // Return success message
      });
  });
});



// Group Creation Route
  app.post('/groups', (req, res) => {
    const { name, userId } = req.body;
  
    if (!name || !userId) {
      return res.status(400).json({ message: 'Group name and userId are required' });
    }
  
    const groupName = name;
  
    // Check if the group name already exists for this user
    const checkGroupQuery = 'SELECT * FROM groups WHERE group_name = ? AND created_by = ?';
    db.query(checkGroupQuery, [groupName, userId], (err, result) => {
      if (err) {
        console.error('Error checking group name:', err);
        return res.status(500).json({ message: 'Error checking group name' });
      }
      if (result.length > 0) {
        return res.status(400).json({ message: 'This group name already exists. Please fill in another name.' });
      }
  
      // Create the group
      const query = 'INSERT INTO groups (group_name, created_by) VALUES (?, ?)';
      db.query(query, [groupName, userId], (err, result) => {
        if (err) {
          console.error('Error creating group:', err);
          return res.status(500).json({ message: 'Error creating group' });
        }
  
        // After creating the group, add the creator as admin in the group_members table
        const groupId = result.insertId;
        const insertAdminQuery = 'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)';
        db.query(insertAdminQuery, [groupId, userId, 'admin'], (err) => {
          if (err) {
            console.error('Error adding admin to group_members table:', err);
            return res.status(500).json({ message: 'Error adding admin to group' });
          }
  
          return res.status(201).json({ message: 'Group created successfully', groupId });
        });
      });
    });
  });
  

// Route to fetch all groups for a specific user (including their roles)
app.get('/groups/:userId', (req, res) => {
  const { userId } = req.params;

  const query = 
    `SELECT g.id, g.group_name, gm.role
     FROM groups g
     LEFT JOIN group_members gm ON g.id = gm.group_id
     WHERE gm.user_id = ?`;

  db.query(query, [userId, userId], (err, result) => {
    if (err) {
      console.error('Error fetching groups:', err);
      return res.status(500).json({ message: 'Error fetching groups' });
    }
    return res.json(result);
  });
});

// Route to check if a group name already exists for the user
app.post('/checkGroupName', (req, res) => {
  const { groupName, userId } = req.body;

  const query = 'SELECT * FROM groups WHERE group_name = ? AND created_by = ?';
  db.query(query, [groupName, userId], (err, results) => {
    if (err) {
      console.error('Error checking group name:', err);
      return res.status(500).send('Error checking group name.');
    }
    res.json(results[0]);
  });
});
// Route to add a member to a group
app.post('/addMemberToGroup', (req, res) => {
  const { groupId, userId, role } = req.body;

  // Check if the user exists in the database
  const checkUserQuery = 'SELECT * FROM users WHERE id = ?';
  db.query(checkUserQuery, [userId], (err, userResults) => {
      if (err) {
          console.error('Error checking user:', err);
          return res.status(500).send('Error checking user.');
      }
      if (userResults.length === 0) {
          return res.status(404).send('User not found.');
      }

      // Check if the user is already a member of the group
      const checkMembershipQuery = 'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?';
      db.query(checkMembershipQuery, [groupId, userId], (err, results) => {
          if (err) {
              console.error('Error checking membership:', err);
              return res.status(500).send('Error checking membership.');
          }
          if (results.length > 0) {
              return res.status(400).send('User is already a member of this group.');
          }

          // Insert the new member into the group
          const insertMemberQuery = 'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)';
          db.query(insertMemberQuery, [groupId, userId, role], (err, insertResults) => {
              if (err) {
                  console.error('Error adding member:', err);
                  return res.status(500).send('Error adding member.');
              }
              return res.send('Member added successfully!');
          });
      });
  });
});


// Route to delete a group
app.delete('/groups/:groupId', (req, res) => {
  const groupId = req.params.groupId;

  // First, delete members from the group
  const deleteMembersQuery = 'DELETE FROM group_members WHERE group_id = ?';
  db.query(deleteMembersQuery, [groupId], (err) => {
    if (err) {
      console.error('Error deleting members from group:', err);
      return res.status(500).send('Error deleting members from group.');
    }

    // Then, delete the group itself
    const deleteGroupQuery = 'DELETE FROM groups WHERE id = ?';
    db.query(deleteGroupQuery, [groupId], (err) => {
      if (err) {
        console.error('Error deleting group:', err);
        return res.status(500).send('Error deleting group.');
      }
      res.send('Group deleted successfully!');
    });
  });
});

// Fetch all users for adding as members (for admin)
app.get('/users', (req, res) => {
  const query = 'SELECT id, email FROM users';
  db.query(query, (err, results) => {
    if (err) {
      console.error('Error fetching users:', err);
      return res.status(500).send('Error fetching users.');
    }
    res.json(results);
  });
});

// Route to fetch all groups for a specific user (including their roles and related group members)
app.get('/groups/:userId', (req, res) => {
  const { userId } = req.params;

  const query = `
    SELECT g.id AS group_id, g.group_name, gm.role AS user_role, 
           m.user_id AS member_id, m.role AS member_role
    FROM groups g
    LEFT JOIN group_members gm ON g.id = gm.group_id AND gm.user_id = ?
    LEFT JOIN group_members m ON g.id = m.group_id AND m.user_id != ?
    WHERE gm.user_id = ?`;

  db.query(query, [userId, userId, userId], (err, result) => {
    if (err) {
      console.error('Error fetching groups:', err);
      return res.status(500).json({ message: 'Error fetching groups' });
    }

    const groups = result.reduce((acc, row) => {
      const groupIndex = acc.findIndex(group => group.group_id === row.group_id);
      
      if (groupIndex === -1) {
        acc.push({
          group_id: row.group_id,
          group_name: row.group_name,
          user_role: row.user_role,
          members: [
            { member_id: row.member_id, role: row.member_role }
          ]
        });
      } else {
        acc[groupIndex].members.push({
          member_id: row.member_id,
          role: row.member_role
        });
      }

      return acc;
    }, []);

    return res.json(groups);
  });
});

// Route to fetch all members of a specific group (by groupId)
app.get('/groups/:groupId/members', (req, res) => {
    const { groupId } = req.params;  // Extract the groupId from the request parameters

    // Query to fetch all members and their roles for the specified group
    const query = `
      SELECT m.user_id AS member_id, m.role AS member_role, u.name AS member_name, u.email AS member_email, m.group_id AS groupId
      FROM group_members m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.group_id = ?`;

    // Execute the query with the provided groupId
    db.query(query, [groupId], (err, result) => {
      if (err) {
        console.error('Error fetching group members:', err);
        return res.status(500).json({ message: 'Error fetching group members' });
      }
      
      // If no members are found, return a 404 response
      if (result.length === 0) {
        return res.status(404).json({ message: 'No members found for this group' });
      }

      // Respond with the result
      return res.json({ members: result });
    });
});

// Example route to fetch files for a group
app.get('/groups/:groupId/files', (req, res) => {
  const { groupId } = req.params;

  // Query to get files for the group
  const query = `
      SELECT f.file_name, f.file_path, f.uploaded_by, u.name
      FROM files f
      LEFT JOIN users u ON f.uploaded_by = u.id
      WHERE f.group_id = ?`;

  db.query(query, [groupId], (err, result) => {
      if (err) {
          console.error('Error fetching files:', err);
          return res.status(500).json({ message: 'Error fetching files' });
      }

      if (result.length === 0) {
          return res.status(404).json({ message: 'No files found for this group' });
      }

      return res.json({ files: result });
  });
});

// Path for file uploads
const uploadFolderPath = path.join(__dirname, 'uploads');

// Ensure the upload folder exists
if (!fs.existsSync(uploadFolderPath)) {
  fs.mkdirSync(uploadFolderPath, { recursive: true });
  console.log('Upload folder created successfully.');
} else {
  console.log('Upload folder already exists.');
}

// Multer setup for file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadFolderPath);  // Save files to the 'uploads' folder
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname); // Save file with a unique name
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB file size limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'audio/mpeg', 'audio/wav', 'audio/ogg',
      'video/mp4', 'video/avi', 'video/mkv',
      'audio/x-wav', 'audio/aac', 'audio/flac'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);  // Accept the file
    } else {
      cb(new Error('Invalid file type'), false);  // Reject the file
    }
  }
});

// Serve static files (like videos) from the 'uploads' folder
app.use('/files', express.static(uploadFolderPath));

// Example route to handle file uploads
app.post('/uploads', upload.single('file'), (req, res) => {
  const { userId, groupId } = req.body;  // Get userId and groupId from the request body

  // Ensure userId and groupId are provided
  if (!userId || !groupId) {
    return res.status(400).json({ error: 'User ID and Group ID are required.' });
  }

  // Validate the user exists in the database
  db.query('SELECT id FROM users WHERE id = ?', [userId], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error while verifying user.' });
    }

    if (results.length === 0) {
      return res.status(400).json({ error: 'Invalid User ID.' });
    }

    // Prepare file details for the database
    const fileDetails = {
      userId: userId,
      fileName: req.file.filename,
      filePath: req.file.path,
      fileSize: req.file.size || null,
      fileType: path.extname(req.file.originalname).substring(1) || null,
      mimeType: req.file.mimetype || null
    };

    // Insert file details into the database
    const sql = `
      INSERT INTO files (group_id, uploaded_by, file_name, file_path, file_size, file_type, mime_type) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
      groupId,
      userId,
      fileDetails.fileName,
      fileDetails.filePath,
      fileDetails.fileSize,
      fileDetails.fileType,
      fileDetails.mimeType
    ], (err, result) => {
      if (err) {
        console.error('Database insertion error:', err);
        return res.status(500).json({ error: 'Failed to save file details to the database.' });
      }

      res.status(200).json({ success: true, message: 'File uploaded and saved successfully.' });
    });
  });
});

// Example route to serve files dynamically
app.get('/files/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(__dirname, 'uploads', filename);
  res.sendFile(filePath);
});

// Tracking file access (as per your original code)
app.post('/track-file-access', (req, res) => {
  const { userId, fileName, groupName, filePath } = req.body;

  // First, join file_access_history with the files table to get file_id by file_name
  const getFileIdQuery = `
    SELECT fah.id AS file_access_id, f.id AS file_id
    FROM file_access_history fah
    JOIN files f ON fah.file_id = f.id
    WHERE f.file_name = ? AND fah.user_id = ? AND fah.group_id = ? AND fah.file_path = ? 
  `;
  
  db.query(getFileIdQuery, [fileName, userId, groupName, filePath], (err, results) => {
    if (err) {
      console.error('Error fetching file access details:', err);
      return res.status(500).send('Failed to fetch file access details');
    }

    if (results.length > 0) {
      // If a record exists, update the accessed_at timestamp
      const updateQuery = `
        UPDATE file_access_history
        SET accessed_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;
      db.query(updateQuery, [results[0].file_access_id], (err, result) => {
        if (err) {
          console.error('Error updating file access history:', err);
          return res.status(500).send('Failed to update file access history');
        }
        res.status(200).send('File access history updated');
      });
    } else {
      // If no record exists, insert a new record with the file_id obtained from the join
      const getFileIdForInsertQuery = 'SELECT id FROM files WHERE file_name = ?';
      
      db.query(getFileIdForInsertQuery, [fileName], (err, fileResults) => {
        if (err) {
          console.error('Error fetching file_id for insertion:', err);
          return res.status(500).send('Failed to fetch file_id');
        }

        if (fileResults.length === 0) {
          return res.status(404).send('File not found');
        }

        const fileId = fileResults[0].id;  // Get the file_id

        const insertQuery = `
          INSERT INTO file_access_history (user_id, file_id, group_id, file_path, accessed_at)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        `;
        db.query(insertQuery, [userId, fileId, groupName, filePath], (err, result) => {
          if (err) {
            console.error('Error inserting file access history:', err);
            return res.status(500).send('Failed to insert file access history');
          }
          res.status(200).send('File access history recorded');
        });
      });
    }
  });
});

// Fetch file history with JOIN
app.get('/file-history/:userId', (req, res) => {
  const userId = req.params.userId;

  const query = `
    SELECT fah.id, f.file_name, f.file_path, g.group_name, fah.accessed_at
    FROM file_access_history fah
    JOIN files f ON fah.file_id = f.id
    JOIN groups g ON fah.group_id = g.id
    WHERE fah.user_id = ?
    ORDER BY fah.accessed_at DESC;
  `;

  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error('Error fetching file history:', err);
      return res.status(500).send('Failed to fetch file access history');
    }
    res.status(200).json(results);
  });
});

app.get('/file-preview/:fileName', (req, res) => {
  const { fileName } = req.params;

  const filePath = path.join(__dirname, 'uploads', fileName);
  if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
  } else {
      res.status(404).send('File not found');
  }
});

// Route to serve the uploaded file
app.get('/file/:fileName', (req, res) => {
  const { fileName } = req.params;

  // Check if the file exists in the 'uploads' folder
  const filePath = path.join(__dirname, 'uploads', fileName);

  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).json({ error: 'File not found.' });
  }
});

app.get('/get-group-id', (req, res) => {
  const { groupName } = req.query;

  // Check if groupName is provided
  if (!groupName) {
      return res.status(400).json({ error: 'Group name is required.' });
  }

  // Query the database for the groupId associated with the groupName
  db.query('SELECT id FROM groups WHERE group_name = ?', [groupName], (err, results) => {
      if (err) {
          console.error('Database error:', err);  // Log error for debugging
          return res.status(500).json({ error: 'Database error while fetching groupId.' });
      }

      // If no matching group is found, return a 404
      if (results.length === 0) {
          return res.status(404).json({ error: 'Group not found.' });
      }

      // Send the groupId as the response
      const groupId = results[0].id;
      res.json({ groupId });
  });
});

// Route to delete a member from a group
app.delete('/groups/:groupId/members/:userId', (req, res) => {
  const { groupId, userId } = req.params; // Extract groupId and userId from request parameters

  // Query to delete the member from the group
  const query = 'DELETE FROM group_members WHERE group_id = ? AND user_id = ?';
  
  db.query(query, [groupId, userId], (err, results) => {
    if (err) {
      console.error('Error deleting member from group:', err);
      return res.status(500).json({ message: 'Error deleting member from group.' });
    }

    // If no rows were affected, it means the member doesn't exist in the group
    if (results.affectedRows === 0) {
      return res.status(404).json({ message: 'Member not found in the group.' });
    }

    res.status(200).json({ message: 'Member deleted successfully!' });
  });
});




// Start server
const PORT = process.env.PORT || 8081;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

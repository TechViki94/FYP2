const express = require("express");
const cors = require("cors");
const mysql = require("mysql");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const dotenv = require('dotenv');
const multer = require('multer'); // Import multer
const path = require("path");
const fs = require("fs"); // Import fs module here
const ffmpeg = require('fluent-ffmpeg');
const wavEncoder = require('wav-encoder');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const whisper = require('openai-whisper'); // Ensure this is the correct library
const JSZip = require('jszip');
const xml2js = require('xml2js');
const { exec } = require("child_process");
const { AppBlockingSharp } = require("@mui/icons-material");

dotenv.config(); // Load environment variables

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.urlencoded({ extended: true }));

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
    const { email, password, confirmPassword, name, contactNumber } = req.body; // Destructure name and contactNumber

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
    const { otp } = req.body; // Remove email from the body

    if (!otp) {
        return res.status(400).json({ error: "OTP is required." });
    }

    const sql = "SELECT * FROM users WHERE otp = ?";
    db.query(sql, [otp], (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Database error" });
        }

        if (results.length === 0) {
            return res.status(401).json({ error: "Invalid OTP" }); // Handle invalid OTP
        }

        const user = results[0];

        // Check OTP and expiration
        const currentTime = new Date();
        if (currentTime > new Date(user.otp_expiration)) {
            return res.status(401).json({ error: "Expired OTP", resendOtp: true }); // Indicate OTP expired
        }

        // Mark the user as verified
        const updateSql = "UPDATE users SET verified = ?, otp = ?, otp_expiration = ? WHERE email = ?";
        db.query(updateSql, [true, null, null, user.email], (err) => {
            if (err) {
                return res.status(500).json({ error: "Error verifying OTP" });
            }
            return res.status(200).json({ message: "Email verification successful, your account has been successfully activated!" });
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

app.post('/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required." });
    }

    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) return res.status(500).json({ error: "Database error" });

        if (results.length === 0) return res.status(401).json({ error: "This account does not exist, please check your email address or sign up for a new account." });

        const user = results[0];

        // If email is not verified
        if (!user.verified) {
            const currentTime = new Date();

            // Check if an OTP already exists and is unexpired
            if (user.otp && new Date(user.otp_expiration) > currentTime) {
                // Notify user to use the existing OTP instead of sending a new one
                return res.status(403).json({
                    error: "Email not verified. Please use the OTP already sent to your email.",
                    redirectTo: "/verify-otp"
                });
            } else {
                // Generate and send a new OTP if none exists or if expired
                const otp = generateOtp();
                const expiration = otpExpirationTime();

                const updateSql = "UPDATE users SET otp = ?, otp_expiration = ? WHERE email = ?";
                db.query(updateSql, [otp, expiration, email], async (err) => {
                    if (err) return res.status(500).json({ error: "Error updating OTP" });
                });
            }
        } else {
            // Proceed to check password if email is verified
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
        return res.status(400).json({ message: 'Group name already exists for this user' });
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

    // Check if the user is already a member
    const checkQuery = 'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?';
    db.query(checkQuery, [groupId, userId], (err, results) => {
        if (err) {
            console.error('Error checking member:', err);
            return res.status(500).send('Error checking membership.');
        }
        if (results.length > 0) {
            return res.status(400).send('User is already a member of this group.');
        }

        // Insert the new member into the group
        const query = 'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)';
        db.query(query, [groupId, userId, role], (err, results) => {
            if (err) {
                console.error('Error adding member:', err);
                return res.status(500).send('Error adding member.');
            }
            res.send('Member added successfully!');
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

    // Organize the response to include the group members as an array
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
      SELECT f.file_name, f.file_path, f.uploaded_by, u.name, f.id, f.uploaded_at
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
      'audio/x-wav', 'audio/aac', 'audio/flac',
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

app.get('/get-transcription', async (req, res) => {
  const filePath = req.query.filePath;
  if (!filePath) {
      return res.status(400).json({ error: 'Missing filePath parameter' });
  }

  try {
      const transcriptionData = await transcribeFile(filePath);
      console.log('Transcription data:', transcriptionData); // Log transcription data
      res.json(transcriptionData); // Ensure response is sent
  } catch (error) {
      console.error('Error transcribing file:', error);
      res.status(500).json({ error: 'Error transcribing file', details: error.message });
  }
});

async function transcribeFile(filePath) {
  const fileExtension = path.extname(filePath).toLowerCase();

  switch (fileExtension) {
      case '.mp3':
      case '.wav':
          return await transcribeAudio(filePath);
      case '.mp4':
      case '.avi':
          return await transcribeVideo(filePath);
      case '.pdf':
          return await transcribePDF(filePath);
      case '.docx':
          return await transcribeDOCX(filePath);
      case '.pptx':
          return await transcribePPTX(filePath);
      default:
          throw new Error(`Unsupported file type: ${fileExtension}`);
  }
}

async function transcribeAudio(filePath) {
  return new Promise((resolve, reject) => {
      exec(`python Speaker.py ${filePath}`, (error, stdout, stderr) => {
          if (error) {
              console.error(`Error: ${stderr}`);
              reject(error);
          }
          try {
              const transcription = JSON.parse(stdout);
              console.log('Audio Transcription:', transcription); // Log parsed transcription data
              resolve({ fileType: 'audio', transcription });
          } catch (parseError) {
              reject(parseError);
          }
      });
  });
}

async function transcribeVideo(filePath) {
  return new Promise((resolve, reject) => {
    exec(`python Speaker.py "${filePath}"`, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${stderr}`);
        reject(error);
    }
    try {
        const transcription = JSON.parse(stdout);
        console.log('Video Transcription:', transcription); // Log parsed transcription data
        resolve({ fileType: 'audio', transcription });
    } catch (parseError) {
        reject(parseError);
    }
});
});
}

async function transcribeAudioWithTimestamps(audioFile) {
  const model = await whisper.loadModel("base");
  const result = await model.transcribe(audioFile, { withTimestamps: true });
  return result.segments.map(segment => ({
      start: formatTime(segment.start),
      end: formatTime(segment.end),
      text: segment.text
  }));
}

async function transcribePDF(filePath) {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    return {
        fileType: 'pdf',
        transcription: data.text.split('\n').map((text, index) => ({ page: index + 1, text })),
    };
}

async function transcribeDOCX(filePath) {
    try {
        const result = await mammoth.extractRawText({ path: filePath });
        console.log('Extracted text:', result.value);

        const paragraphs = result.value.split(/(\n{2,}|<PAGE BREAK>)/).filter(Boolean);
        const transcription = [];
        const pageSize = 500;

        let currentPage = 1;
        let currentText = '';

        paragraphs.forEach(paragraph => {
            if (currentText.length + paragraph.length > pageSize) {
                transcription.push({
                    page: `Page ${currentPage}:`,
                    text: currentText.trim()
                });
                currentPage++;
                currentText = '';
            }
            currentText += paragraph + '\n\n';
        });

        if (currentText) {
            transcription.push({
                page: `Page ${currentPage}:`,
                text: currentText.trim()
            });
        }

        console.log('Transcription:', transcription);

        return {
            fileType: 'docx',
            transcription,
        };
    } catch (error) {
        console.error('Error transcribing DOCX:', error);
        throw error;
    }
}

async function transcribePPTX(filePath) {
  return new Promise((resolve, reject) => {
      fs.readFile(path.resolve(__dirname, filePath), async (err, data) => {
          if (err) return reject(err);

          try {
              const zip = await JSZip.loadAsync(data);
              const slides = [];

              // Extract slide numbers correctly
              const slideFiles = Object.keys(zip.files)
                  .filter(filename => filename.match(/ppt\/slides\/slide\d+\.xml/))
                  .sort((a, b) => {
                      const numA = parseInt(a.match(/slide(\d+)\.xml/)[1]);
                      const numB = parseInt(b.match(/slide(\d+)\.xml/)[1]);
                      return numA - numB; // Sort slides in numerical order
                  });

              for (let i = 0; i < slideFiles.length; i++) {
                  const filename = slideFiles[i];
                  const slideContent = await zip.files[filename].async('text');

                  // Extract text properly from XML (ensuring no missing slides)
                  const textContent = slideContent
                      .replace(/<[^>]+>/g, ' ')  // Remove XML tags
                      .replace(/\s+/g, ' ')      // Remove extra spaces
                      .trim();

                  slides.push({
                      slide: `Slide ${i + 1}`,  // Maintain exact slide number
                      text: textContent
                  });
              }

              console.log('Processed slides:', slides.length); // Debugging

              resolve({
                  fileType: 'pptx',
                  transcription: slides,
              });
          } catch (error) {
              reject(error);
          }
      });
  });
}

app.post("/save-transcription", (req, res) => {
  const { user_id, file_path, file_type, group_name, transcription_data } = req.body;

  console.log("Received Data:", req.body);
  
  // Step 1: Retrieve file_id from file_access_history
  const getFileIdSql = `
    SELECT file_id FROM file_access_history 
    WHERE user_id = ? 
    ORDER BY accessed_at DESC LIMIT 30
  `;

  db.query(getFileIdSql, [user_id], (err, results) => {
    if (err) {
      console.error("Error fetching file_id:", err);
      return res.status(500).json({ error: "Database error", details: err.message });
    }

    if (results.length === 0) {
      return res.status(400).json({ error: "No file access history found for user" });
    }

    const file_id = results[0].file_id;
    console.log("Retrieved file_id:", file_id);

    // Step 2: Insert into transcription_results
    const insertSql = `
      INSERT INTO transcription_results 
        (user_id, file_id, file_path, file_type, group_name, created_at, transcription_data) 
      VALUES (?, ?, ?, ?, ?, NOW(), ?)
    `;

    db.query(insertSql, [
      user_id, file_id, file_path, file_type, group_name, JSON.stringify(transcription_data)
    ], (err, result) => {
      if (err) {
        console.error("Error saving transcription:", err);
        return res.status(500).json({ error: "Database error", details: err.message });
      }

      return res.status(200).json({
        message: "Transcription saved successfully!",
        id: result.insertId
      });
    });
  });
});

app.post('/track-file-access', (req, res) => {
  const { userId, fileName, groupName, filePath } = req.body;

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

app.get('/files/:fileId/view-status', (req, res) => {
  const { fileId } = req.params;
  const loggedInUserId = req.query.userId; // Assume user ID is passed as a query parameter

  console.log("Received request for file ID:", fileId);

  if (!fileId || !loggedInUserId) {
    return res.status(400).json({ message: "Invalid file ID or user ID" });
  }

  // Query to check if the logged-in user is the uploader of the file
  const uploaderQuery = `SELECT uploaded_by FROM files WHERE id = ?`;

  db.query(uploaderQuery, [fileId], (err, result) => {
    if (err || result.length === 0) {
      console.error('Error fetching file details:', err);
      return res.status(500).json({ message: 'Error fetching file details.' });
    }

    const uploadedBy = result[0].uploaded_by;

    if (uploadedBy !== parseInt(loggedInUserId)) {
      return res.status(403).json({ message: "Unauthorized to view status" });
    }

    // Proceed to fetch view status if authorized
    const viewStatusQuery = `
      SELECT 
          u.id, 
          u.name, 
          CASE 
              WHEN fah.user_id IS NOT NULL THEN 'viewed'
              ELSE 'not_viewed'
          END AS view_status
      FROM group_members gm
      JOIN users u ON gm.user_id = u.id
      JOIN files f ON gm.group_id = f.group_id
      LEFT JOIN file_access_history fah 
          ON fah.user_id = u.id 
          AND fah.file_id = f.id
          AND fah.group_id = f.group_id  
      WHERE f.id = ?
      ORDER BY view_status DESC, u.name;
    `;

    db.query(viewStatusQuery, [fileId], (err, users) => {
      if (err) {
        console.error('Error fetching view status:', err);
        return res.status(500).json({ message: 'Error fetching view status.' });
      }

      res.status(200).json({ viewed: users.filter(user => user.view_status === 'viewed'), notViewed: users.filter(user => user.view_status === 'not_viewed') });
    });
  });
});



app.post('/send-reminder', async (req, res) => {
  try {
      const { userId, fileId } = req.body;

      if (!userId || !fileId) {
          return res.status(400).json({ error: 'User ID and File ID are required' });
      }

      // Fetch file name from the database
      const getFileQuery = 'SELECT file_name FROM files WHERE id = ?';
      db.query(getFileQuery, [fileId], async (err, results) => {
          if (err) {
              console.error('Error fetching file name:', err);
              return res.status(500).json({ error: 'Failed to fetch file name' });
          }

          if (results.length === 0) {
              return res.status(404).json({ error: 'File not found' });
          } 
          const fileName = results[0].file_name;
          const fileNameParts = fileName.split('-');
          const cleanFileName = fileNameParts.slice(1).join('-'); 
          const message = `Reminder: Please check the file '${cleanFileName}'!`;
          const type = 'support'; // Default type
          const status = 'unread';

          const insertReminderQuery = 'INSERT INTO notifications (user_id, file_id, message, type, status) VALUES (?, ?, ?, ?, ?)';

          db.query(insertReminderQuery, [userId, fileId, message, type, status], (err, result) => {
              if (err) {
                  console.error('Error inserting reminder:', err);
                  return res.status(500).json({ error: 'Failed to send reminder' });
              }

              res.json({ success: true, message: 'Reminder sent successfully', fileName });
          });
      });

  } catch (error) {
      console.error('Error sending reminder:', error.message || error);
      res.status(500).json({ error: 'Failed to send reminder', details: error.message || error });
  }
});


app.get("/check-reminder", (req, res) => {
    const { userId, fileId } = req.query;
    
    const query = "SELECT * FROM notifications WHERE user_id = ? AND file_id = ?";
    db.query(query, [userId, fileId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ reminded: results.length > 0 }); // If found, return true
    });
});


// Mark Notification as Read**
app.put('/notifications/read/:id', (req, res) => {
  const { id } = req.params;

  const query = `UPDATE notifications SET status = 'read' WHERE id = ?`;

  db.query(query, [id], (err, result) => {
      if (err) return res.status(500).json({ error: err.message });

      if (result.affectedRows === 0) {
          return res.status(404).json({ message: "Notification not found." });
      }

      res.json({ message: "Notification marked as read." });
  });
});

// Fetch Notifications for a Specific User
app.get("/notifications/:userId", (req, res) => {
  const { userId } = req.params;

  const query = "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC";
  db.query(query, [userId], (err, results) => {
      if (err) {
          return res.status(500).json({ error: err.message });
      }
      res.json(results);
  });
});

app.get('/meeting-minutes', (req, res) => {
  db.query('SELECT * FROM minutes', (err, results) => {
      if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error while fetching meeting minutes.' });
      }
      console.log('Meeting Minutes fetched:', results); // Log results
      res.json(results);
  });
});

app.get('/meeting-minutes/:id', (req, res) => {
  const { id } = req.params;

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid ID format.' });
  }

  db.query('SELECT * FROM minutes WHERE id = ?', [id], (err, results) => {
      if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error while fetching meeting minute.' });
      }

      if (results.length === 0) {
          return res.status(404).json({ error: 'Meeting minute not found.' });
      }

      console.log('Meeting Minute found:', results[0]); // Log result of specific ID
      res.json(results[0]);
  });
});

app.put('/meeting-minutes/:id', (req, res) => {
  const { attendees, date } = req.body;
  const { id } = req.params;

  const sql = "SELECT * FROM minutes WHERE id = ?";
  db.query(sql, [id], (err, results) => {
      if (err) {
          return res.status(500).json({ error: "Database error" });
      }

      if (results.length === 0) {
          return res.status(404).json({ error: "Meeting minute not found." });
      }

      // Update attendees and date
      const updateSql = "UPDATE minutes SET attendees = ?, date = ? WHERE id = ?";
      db.query(updateSql, [attendees, date, id], (err) => {
          if (err) {
              return res.status(500).json({ error: "Error updating meeting data" });
          }
          return res.status(200).json({ message: "Meeting updated successfully!" });
      });
  });
});

app.get('/get-files', (req, res) => {
  const userId = parseInt(req.query.user_id, 10);
  if (isNaN(userId)) {
      return res.status(400).json({ error: "Invalid user_id" });
  }

  const sqlQuery = `
      SELECT tr.file_id AS id, f.file_name AS name
      FROM transcription_results tr
      JOIN files f ON tr.file_id = f.id
      JOIN group_members gm ON f.group_id = gm.group_id
      WHERE gm.user_id = ?
      AND tr.created_at = (
          SELECT MAX(created_at) 
          FROM transcription_results 
          WHERE file_id = tr.file_id
      )
      AND NOT EXISTS (
          SELECT 1 FROM meeting_logs m WHERE m.file_id = tr.file_id
      )`;

  db.query(sqlQuery, [userId], (err, results) => {
      if (err) {
          console.error("Database Error:", err.message);
          return res.status(500).json({ error: err.message });
      }
      res.json(results);
  });
});

app.get("/run-python", (req, res) => {
  const fileId = req.query.file_id;

  if (!fileId) {
    return res.status(400).json({ output: "Error: file_id is required" });
  }

  console.log(`Received file_id: ${fileId}`);  // Debugging line

  const pythonScript = path.join(__dirname, "summary.py");

  exec(`python ${pythonScript} ${fileId}`, (error, stdout, stderr) => {

  // exec(`python3.11 /Users/xinwei/Desktop/BIT304_ver_7_2/summary.py ${fileId}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Execution Error: ${error.message}`);
      return res.status(500).json({ output: `Error: ${error.message}` });
    }
    if (stderr) {
      console.error(`Python Script Error: ${stderr}`);
      return res.status(500).json({ output: `stderr: ${stderr}` });
    }
    console.log(`Python Output: ${stdout}`);
    res.json({ output: stdout });
  });
});


app.get("/files-with-minutes", async (req, res) => {
  const userId = req.query.userId;  // User ID from frontend

  const sql = `
    SELECT 
        m.id AS minutes_id, 
        files.file_name, 
        groups.group_name
    FROM meeting_logs m 
    JOIN files ON m.file_id = files.id
    JOIN group_members ON files.group_id = group_members.group_id
    JOIN groups ON group_members.group_id = groups.id
    WHERE group_members.user_id = ?;
  `;

  db.query(sql, [userId], (err, results) => {
    if (err) {
      console.error("Error fetching minutes:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(results);
  });
});

app.get("/get-minutes-id", async (req, res) => {
  try {
      const { file_id } = req.query; // Get file_id from query params

      if (!file_id) {
          return res.status(400).json({ error: "File ID is required" });
      }

      // Query to find the minutes ID associated with the file ID
      const query = "SELECT id FROM minutes WHERE file_id = ?";
      db.query(query, [file_id], (err, results) => {
          if (err) {
              console.error("Database error:", err);
              return res.status(500).json({ error: "Database error" });
          }

          if (results.length === 0) {
              return res.status(404).json({ error: "Minutes ID not found for this file." });
          }

          res.json({ minutes_id: results[0].id });
      });

  } catch (error) {
      console.error("Server error:", error);
      res.status(500).json({ error: "Server error" });
  }
});

app.get('/meeting-minutes/files/:fileId', (req, res) => {
  const { fileId } = req.params;

  if (isNaN(fileId)) {
    return res.status(400).json({ error: 'Invalid File ID format.' });
  }

  db.query(
    'SELECT * FROM minutes WHERE file_id = ?',
    [fileId],
    (err, results) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Database error while fetching meeting minute.' });
      }

      if (results.length === 0) {
        return res.status(404).json({ error: 'Meeting minute not found for the given File ID.' });
      }

      console.log('Meeting Minute found:', results[0]); // Log result for debugging
      res.json(results[0]);
    }
  );
});

app.get('/api/meeting-minutes', (req, res) => {
  const query = `
      SELECT f.id, f.file_name, 
        CASE 
            WHEN m.file_id IS NOT NULL THEN 1 
            ELSE 0 
        END AS has_summary
      FROM files f 
      LEFT JOIN minutes m ON f.id = m.file_id;

  `;

  db.query(query, (err, results) => {
      if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error while fetching meeting minutes.' });
      }
      res.json(results);
  });
});

app.get("/notifications/details/:id", (req, res) => {
  const notificationId = req.params.id;

  db.query(
      `SELECT f.id AS fileId, f.group_id AS groupId
       FROM notifications n
       LEFT JOIN files f ON n.file_id = f.id
       WHERE n.id = ? LIMIT 1`,
      [notificationId],
      (error, results) => {
          if (error) {
              console.error("Database error:", error);
              return res.status(500).json({ error: "Server error", details: error.message });
          }

          console.log("Query Result:", results); // Debugging

          if (!results || results.length === 0 || !results[0].groupId) {
              return res.status(404).json({ error: "Notification details not found" });
          }

          res.json(results[0]); // Return the first result
      }
  );
});

app.get("/templates", (req, res) => {
  const sql = "SELECT id, format_name AS title, format_body AS content FROM meeting_formats ORDER BY id DESC";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching templates:", err);
      res.status(500).json({ error: "Failed to fetch templates" });
    } else {
      res.json(results);
    }
  });
});

app.get("/run-python-test", (req, res) => {
  const fileId = req.query.file_id;

  if (!fileId) {
    return res.status(400).json({ output: "Error: file_id is required" });
  }

  const pythonScript = path.join(__dirname, "generate_summary.py");

  exec(`python ${pythonScript} ${fileId}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Execution Error: ${error.message}`);
      return res.status(500).json({ output: `Execution Error: ${error.message}` });
    }
    if (stderr) {
      console.error(`Script stderr: ${stderr}`);
      return res.status(500).json({ output: `stderr: ${stderr}` });
    }
    res.json({ output: stdout });
  });
});

app.post("/summarize", (req, res) => {
  const fileId = req.body.file_id; // Use req.body instead of req.query
  const userId = req.body.user_id;  // Use req.body instead of req.query
  const templateId = req.body.template_id;  // Use req.body instead of req.query

  if (!fileId) {
    return res.status(400).json({ output: "Error: file_id is required" });
  }
  if (!userId) {
    return res.status(400).json({ output: "Error: user_id is required" });
  }
  if (!templateId) {
    return res.status(400).json({ output: "Error: template_id is required" });
  }

  const pythonScript = path.join(__dirname, "generate_summary.py");

  exec(`python ${pythonScript} ${fileId} ${userId} ${templateId}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Execution Error: ${error.message}`);
      return res.status(500).json({ output: `Execution Error: ${error.message}` });
    }
    if (stderr) {
      console.error(`Script stderr: ${stderr}`);
      return res.status(500).json({ output: `stderr: ${stderr}` });
    }

    db.query(
      'SELECT id FROM meeting_logs WHERE file_id = ? ORDER BY id DESC LIMIT 1',
      [fileId],
      (err, results) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ output: 'Error querying the database for meeting log ID.' });
        }

        if (results.length === 0) {
          return res.status(404).json({ output: 'No meeting log found for the provided file_id.' });
        }

        const meetingLogId = results[0].id; // Get the ID of the meeting log

        // Return the generated summary and meeting log ID in the response
        res.json({
          output: stdout,
          meetingLogId: meetingLogId // Include the ID in the response
        });
      }
    );
  });
});

app.get('/minutes/:id', (req, res) => {
  const { id } = req.params;

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid ID format.' });
  }

  // Sort by created_at or id (descending) to get the latest one
  db.query(
    'SELECT * FROM meeting_logs WHERE id = ? ORDER BY id DESC LIMIT 1',
    [id],
    (err, results) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Database error while fetching meeting minute.' });
      }

      if (results.length === 0) {
        return res.status(404).json({ error: 'Meeting minute not found.' });
      }

      console.log('Latest Meeting Minute for file_id found:', results[0]);
      res.json(results[0]);
    }
  );
});




const uploads = multer();

app.post('/send-email', uploads.single('file'), async (req, res) => {
  try {
    const email = req.body.email;
    const fileBuffer = req.file.buffer;
    const fileName = req.file.originalname;

    console.log("📧 Sending to:", email);

    // Validate email format again at backend
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailPattern.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'xwkhor0713@gmail.com',
        pass: 'rure lsuv yxnm lrkz', // App password
      },
    });

    const mailOptions = {
      from: 'xwkhor0713@gmail.com',
      to: email,
      subject: 'Meeting Summary Attached',
      text: 'Kindly find the attached document containing the meeting summary for your reference.',
      attachments: [
        {
          filename: fileName,
          content: fileBuffer,
        },
      ],
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json({ message: 'Email sent successfully.' });

  } catch (err) {
    console.error("❌ Error sending email:", err);
    res.status(500).json({
      message: 'Failed to send email',
      error: err.message,
    });
  }
});

app.put('/minutes/:id/approved', (req, res) => {
  const { id } = req.params;
  const { status, admin_comments, user_role } = req.body; // User role must be sent in request
 
  if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid ID format.' });
  }
 
  if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Use "approved" or "rejected".' });
  }
 
  if (user_role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Only admins can approve or reject minutes.' });
  }
 
  // Check current status of the meeting
  db.query('SELECT id, status FROM meeting_logs WHERE id = ?', [id], (err, results) => {
      if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error while checking meeting.' });
      }
 
      if (results.length === 0) {
          return res.status(404).json({ error: 'Meeting minute not found.' });
      }
 
      const currentStatus = results[0].status;
 
      console.log(`Current Status: ${currentStatus}`);  // Debugging output
 
      // If the status is not 'pending_review', reject the action with appropriate error messages
      if (status === 'approved' && currentStatus !== 'pending_review') {
          return res.status(400).json({ error: 'Cannot approve this meeting. Invalid current status.' });
      }
 
      if (status === 'rejected' && currentStatus !== 'pending_review') {
          return res.status(400).json({ error: 'Cannot reject this meeting. Invalid current status.' });
      }
 
      // Ensure admin comments are provided when rejecting
      if (status === 'rejected' && !admin_comments) {
          return res.status(400).json({ error: 'Admin comments are required when rejecting meeting minutes.' });
      }
 
      // Update status and admin_comments for approved or rejected meeting
      const updateSql = `
          UPDATE meeting_logs
          SET status = ?, admin_comments = ?
          WHERE id = ?
      `;
 
      // Save the new status and comments (if rejection)
      db.query(updateSql, [status, admin_comments || null, id], (err, result) => {
          if (err) {
              console.error('Approval update error:', err);
              return res.status(500).json({ error: 'Error updating approval status.' });
          }
 
          console.log(`Meeting minutes with ID ${id} marked as ${status}.`);
 
          res.status(200).json({
              message: `Meeting minutes ${status} successfully!`,
              status: status,
              admin_comments: admin_comments || ''
          });
      });
  });
});

app.put('/minutes/:id', (req, res) => {
  const { id } = req.params;
  const { summary } = req.body; // Only require summary

  // Remove status validation
  if (!summary) {
    return res.status(400).json({ error: 'Summary is required.' });
  }

  const checkMeetingSql = 'SELECT id FROM meeting_logs WHERE id = ?';
  db.query(checkMeetingSql, [id], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error while checking meeting.' });
    }

    if (results.length === 0) {
      return res.status(404).json({ error: 'Meeting not found.' });
    }

    // Update only the summary (keep existing status)
    const updateSql = 'UPDATE meeting_logs SET summary = ? WHERE id = ?';
    db.query(updateSql, [summary, id], (err, result) => {
      if (err) {
        console.error('Error updating meeting:', err);
        return res.status(500).json({ error: 'Error updating meeting minutes.' });
      }

      if (result.affectedRows === 0) {
        return res.status(400).json({ error: 'No changes made.' });
      }

      // Return the updated record (with existing status)
      const getUpdatedSql = 'SELECT * FROM meeting_logs WHERE id = ?';
      db.query(getUpdatedSql, [id], (err, updatedResults) => {
        if (err) {
          console.error('Error fetching updated record:', err);
          return res.status(500).json({ error: 'Error fetching updated meeting.' });
        }
        res.status(200).json({
          message: 'Meeting summary updated successfully!',
          data: updatedResults[0]
        });
      });
    });
  });
});

// New unified search endpoint
app.get('/search', async (req, res) => {
  const { keyword } = req.query;

  if (!keyword) {
    return res.status(400).json({ error: 'Keyword is required' });
  }

  try {
    // Search transcriptions
    const transcriptionResults = await new Promise((resolve, reject) => {
      db.query(
        `SELECT transcription_data FROM transcription_results WHERE transcription_data LIKE ?`,
        [`%${keyword}%`],
        (err, results) => {
          if (err) reject(err);
          else resolve(results);
        }
      );
    });

    // ✅ Search summaries with file_id
    const summaryResults = await new Promise((resolve, reject) => {
      db.query(
        `SELECT file_id, summary FROM meeting_logs WHERE summary LIKE ?`,
        [`%${keyword}%`],
        (err, results) => {
          if (err) reject(err);
          else resolve(results);
        }
      );
    });

    // Process transcriptions
    const filteredTranscriptions = transcriptionResults
      .map(row => row.transcription_data)
      .flatMap(data => data.split('",'))
      .filter(line => line.toLowerCase().includes(keyword.toLowerCase()))
      .map(line => line.replace(/[\[\]{}"]/g, '').trim());

    // ✅ Process summaries and include file_id in results
    const filteredSummaries = summaryResults
      .map(row => ({
        file_id: row.file_id,
        summary: row.summary
      }))
      .flatMap(({ file_id, summary }) =>
        summary.split('\n').map(line => ({
          file_id,
          line: line.replace(/[\[\]{}"]/g, '').trim()
        }))
      )
      .filter(item => item.line.toLowerCase().includes(keyword.toLowerCase()));

    res.json({
      transcription: filteredTranscriptions,
      summary: filteredSummaries // array of { file_id, line }
    });

  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/meeting-logs/:file_id', (req, res) => {
  const { file_id } = req.params;
  // Query the database using the file_id
  db.query('SELECT * FROM meeting_logs WHERE file_id = ?', [file_id], (err, results) => {
    if (err) {
      return res.status(500).json({ error: 'Internal server error' });
    }
    if (results.length === 0) {
      return res.status(404).json({ error: 'Summary not found' });
    }
    res.json(results[0]);  // Respond with the summary data
  });
});

// Start server
const PORT = process.env.PORT || 8081;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

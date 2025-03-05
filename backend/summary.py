import google.generativeai as genai
import mysql.connector
import re
import sys


# Configure Google AI
genai.configure(api_key="AIzaSyDgPfeiwOCqlO_bxE4Fmqf0heK9MlMFE_A")
model = genai.GenerativeModel("gemini-1.5-flash")

# Connect to MySQL
try:
    mydb = mysql.connector.connect(
        host="localhost",
        user="root",
        password="",
        database="myapp"
    )
    mycursor = mydb.cursor()

    print("Command-line arguments received:", sys.argv)  # Debugging line

    if len(sys.argv) < 2:
        print("Error: file_id is required")
        sys.exit(1)

    file_id = sys.argv[1]  # Capture file_id from command-line argument
    print(f"Processing file_id: {file_id}")  # Debugging line

    # Execute SQL query correctly
    mycursor.execute("""
        SELECT transcription_data FROM transcription_results
        WHERE file_id = %s
        ORDER BY created_at DESC
        LIMIT 1;
    """, (file_id,))  # Pass as a single-element tuple

    result = mycursor.fetchone()
    
    if result:
        meeting_transcript = result[0]  # Extract transcription text
    else:
        print("No transcription data found.")
        exit()

    # Prepare AI prompt
    prompt = f"""Please summarize the following meeting transcript into concise minutes, including attendee, project goals, key discussion, key milestone, clear task allocation for each person, action items, and next meeting, using the format:

    **Meeting Minutes**

    **Date:** [Insert Date]  
    **Attendees:** [List Attendees]  
    **Project Goal:** [Project Goal]  

    **Key Discussion Points:**  
    * [Point 1]  
    * [Point 2]  

    **Key Milestones:**  
    * [Milestone 1]  
    * [Milestone 2]  

    **Task Allocation:**  
    * **[Person]:** [Task]  
    * **[Person]:** [Task]  

    **Action Items:**  
    * [Action Item 1]  
    * [Action Item 2]  

    **Next Meeting:** [Date/Time]  

    {meeting_transcript}
    """

    # Generate AI response
    response = model.generate_content(prompt)
    minutes_text = response.text

    # Extract and clean data
    def clean_text(text):
        return re.sub(r"\*\*|[\n]+", " ", text).strip()

    minutes_data = {}
    minutes_data["Date"] = clean_text(re.search(r"Date:\s*(.*)", minutes_text).group(1)) if re.search(r"Date:\s*(.*)", minutes_text) else None
    minutes_data["Attendees"] = clean_text(re.search(r"Attendees:\s*(.*)Project Goal", minutes_text, re.DOTALL).group(1)) if re.search(r"Attendees:\s*(.*)Project Goal", minutes_text, re.DOTALL) else None
    minutes_data["Goals"] = clean_text(re.search(r"Project Goals?:\s*(.*)Key Discussion Points", minutes_text, re.DOTALL).group(1)) if re.search(r"Project Goals?:\s*(.*)Key Discussion Points", minutes_text, re.DOTALL) else None
    minutes_data["Key Points"] = clean_text(re.search(r"Key Discussion Points:\s*(.*)Key Milestones:", minutes_text, re.DOTALL).group(1)) if re.search(r"Key Discussion Points:\s*(.*)Key Milestones:", minutes_text, re.DOTALL) else None
    minutes_data["Milestones"] = clean_text(re.search(r"Key Milestones:\s*(.*)Task Allocation:", minutes_text, re.DOTALL).group(1)) if re.search(r"Key Milestones:\s*(.*)Task Allocation:", minutes_text, re.DOTALL) else None
    minutes_data["Tasks"] = clean_text(re.search(r"Task Allocation:\s*(.*)Action Items:", minutes_text, re.DOTALL).group(1)) if re.search(r"Task Allocation:\s*(.*)Action Items:", minutes_text, re.DOTALL) else None
    minutes_data["Actions"] = clean_text(re.search(r"Action Items:\s*(.*)Next Meeting:", minutes_text, re.DOTALL).group(1)) if re.search(r"Action Items:\s*(.*)Next Meeting:", minutes_text, re.DOTALL) else None
    minutes_data["Next Meeting"] = clean_text(re.search(r"Next Meeting:\s*(.*)", minutes_text).group(1)) if re.search(r"Next Meeting:\s*(.*)", minutes_text) else None

    # Insert summarized minutes into `minutes` table
    mycursor.execute("""
    CREATE TABLE IF NOT EXISTS minutes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        file_id INT(11),
        date VARCHAR(255),
        attendees TEXT,
        goals TEXT,
        key_points TEXT,
        milestones TEXT,
        tasks TEXT,
        actions TEXT,
        next_meeting VARCHAR(255),
        raw_text TEXT
    )
    """)

    sql = """
    INSERT INTO minutes (file_id, date, attendees, goals, key_points, milestones, tasks, actions, next_meeting, raw_text)
    VALUES (%s,%s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    val = (file_id, minutes_data["Date"], minutes_data["Attendees"], minutes_data["Goals"], minutes_data["Key Points"], minutes_data["Milestones"], minutes_data["Tasks"], minutes_data["Actions"], minutes_data["Next Meeting"], minutes_text)

    mycursor.execute(sql, val)
    mydb.commit()

    print(mycursor.rowcount, "record inserted.")

except mysql.connector.Error as err:
    print(f"MySQL Error: {err}")
except AttributeError as e:
    print(f"Parsing error: The minutes format may have changed. {e}. Raw text:\n{minutes_text}")
except Exception as e:
    print(f"An unexpected error occurred: {e}")
finally:
    if "mydb" in locals() and mydb.is_connected():
        mycursor.close()
        mydb.close()
        print("MySQL connection is closed.")

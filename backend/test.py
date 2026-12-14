import google.generativeai as genai
import mysql.connector
import re
import sys

# Configure Google AI
genai.configure(api_key="AIzaSyDgPfeiwOCqlO_bxE4Fmqf0heK9MlMFE_A")
model = genai.GenerativeModel("gemini-1.5-flash")

try:
    # Connect to MySQL
    mydb = mysql.connector.connect(
        host="localhost",
        user="root",
        password="",
        database="myapp"
    )
    mycursor = mydb.cursor()

    # Set default file_id to 3 if not provided in arguments
    file_id = sys.argv[1] if len(sys.argv) > 1 else 20
    print(f"Using file_id: {file_id}")

    # Get transcript
    mycursor.execute("""
        SELECT transcription_data FROM transcription_results
        WHERE file_id = %s
        ORDER BY created_at DESC
        LIMIT 1
    """, (file_id,))
    result = mycursor.fetchone()

    if not result:
        print("No transcription data found.")
        sys.exit(1)

    meeting_transcript = result[0]

    # Get both content and format body at once
    mycursor.execute("""
        SELECT content, format_body
        FROM meeting_formats
        WHERE id = 1
    """)
    format_result = mycursor.fetchone()

    if not format_result:
        print("No meeting format found.")
        sys.exit(1)

    content = format_result[0]   # This is the context/content of the meeting format
    format_body = format_result[1]  # This is the body of the meeting minutes format

    # Prepare prompt
    prompt = f"""Please summarize the following meeting transcript into concise minutes using \n{content}\n this format:\n\n{format_body}\n\nTranscript:\n{meeting_transcript}"""

    # Generate summary
    response = model.generate_content(prompt)
    minutes_text = response.text

    # Clean text
    def clean_text(text):
        return re.sub(r"\*\*|[\n]+", " ", text).strip()

    # Extract structured fields
    minutes_data = {
        "Date": clean_text(re.search(r"Date:\s*(.*)", minutes_text).group(1)) if re.search(r"Date:\s*(.*)", minutes_text) else None,
        "Attendees": clean_text(re.search(r"Attendees:\s*(.*)Project Goal", minutes_text, re.DOTALL).group(1)) if re.search(r"Attendees:\s*(.*)Project Goal", minutes_text, re.DOTALL) else None,
        "Goals": clean_text(re.search(r"Project Goals?:\s*(.*)Key Discussion Points", minutes_text, re.DOTALL).group(1)) if re.search(r"Project Goals?:\s*(.*)Key Discussion Points", minutes_text, re.DOTALL) else None,
        "Key Points": clean_text(re.search(r"Key Discussion Points:\s*(.*)Key Milestones:", minutes_text, re.DOTALL).group(1)) if re.search(r"Key Discussion Points:\s*(.*)Key Milestones:", minutes_text, re.DOTALL) else None,
        "Milestones": clean_text(re.search(r"Key Milestones:\s*(.*)Task Allocation:", minutes_text, re.DOTALL).group(1)) if re.search(r"Key Milestones:\s*(.*)Task Allocation:", minutes_text, re.DOTALL) else None,
        "Tasks": clean_text(re.search(r"Task Allocation:\s*(.*)Action Items:", minutes_text, re.DOTALL).group(1)) if re.search(r"Task Allocation:\s*(.*)Action Items:", minutes_text, re.DOTALL) else None,
        "Actions": clean_text(re.search(r"Action Items:\s*(.*)Next Meeting:", minutes_text, re.DOTALL).group(1)) if re.search(r"Action Items:\s*(.*)Next Meeting:", minutes_text, re.DOTALL) else None,
        "Next Meeting": clean_text(re.search(r"Next Meeting:\s*(.*)", minutes_text).group(1)) if re.search(r"Next Meeting:\s*(.*)", minutes_text) else None
    }

    # Create meeting_logs table if not exists
    mycursor.execute("""
    CREATE TABLE IF NOT EXISTS meeting_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        file_id INT(11),
        meeting_text LONGTEXT,
        summary LONGTEXT
    )
    """)

    # Insert into meeting_logs
    insert_log_sql = """
    INSERT INTO meeting_logs (file_id, meeting_text, summary)
    VALUES (%s, %s, %s)
    """
    log_val = (
        file_id,
        meeting_transcript,
        minutes_text
    )
    mycursor.execute(insert_log_sql, log_val)
    mydb.commit()
    print("Full transcript and summary inserted into 'meeting_logs'.")

except mysql.connector.Error as err:
    print(f"MySQL Error: {err}")
except AttributeError as e:
    print(f"Parsing error: The minutes format may have changed. {e}\n\nRaw summary:\n{minutes_text}")
except Exception as e:
    print(f"Unexpected error: {e}")
finally:
    if "mydb" in locals() and mydb.is_connected():
        mycursor.close()
        mydb.close()
        print("MySQL connection closed.")

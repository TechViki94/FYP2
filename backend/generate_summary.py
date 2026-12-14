import sys
import mysql.connector
import re
import google.generativeai as genai

# Ensure arguments are provided
if len(sys.argv) < 4:
    print("Error: Missing arguments. Ensure file_id, user_id, and template_id are passed.")
    sys.exit(1)

# Configure Google AI
genai.configure(api_key="AIzaSyDgPfeiwOCqlO_bxE4Fmqf0heK9MlMFE_A")
model = genai.GenerativeModel("gemini-1.5-flash")

def clean_text(text):
    return re.sub(r"\*\*|[\n]+", " ", text).strip()

def summarize_meeting(file_id, user_id, template_id):
    try:
        # Connect to MySQL
        mydb = mysql.connector.connect(
            host="localhost",
            user="root",
            password="",
            database="myapp"
        )
        mycursor = mydb.cursor()

        # Get transcription data
        mycursor.execute("""
            SELECT transcription_data FROM transcription_results
            WHERE file_id = %s
            ORDER BY created_at DESC
            LIMIT 1
        """, (file_id,))
        result = mycursor.fetchone()

        if not result:
            return "Error: No transcription data found."

        meeting_transcript = result[0]

        # Get format body (static format stored in meeting_formats table)
        mycursor.execute("""
            SELECT format_body, content
            FROM meeting_formats
            WHERE id = %s
        """, (template_id,))
        format_result = mycursor.fetchone()

        if not format_result:
            return "Error: No format body found."

        format_body = format_result[0]
        template_content = format_result[1]  # Assuming template_content is stored here

        # Prompt Gemini
        prompt = f"""Please summarize the following meeting transcript using this context:\n{template_content}\n\nWith the following format:\n{format_body}\n\nTranscript:\n{meeting_transcript}"""

        response = model.generate_content(prompt)
        minutes_text = response.text

        # Insert full transcript and summary
        mycursor.execute("""
            CREATE TABLE IF NOT EXISTS meeting_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                file_id INT(11),
                user_id INT(11),
                summary LONGTEXT
            )
        """)
        mycursor.execute("""
            INSERT INTO meeting_logs (file_id, user_id, summary)
            VALUES (%s, %s, %s)
        """, (file_id, user_id, minutes_text))
        mydb.commit()

        return minutes_text

    except mysql.connector.Error as err:
        return f"MySQL Error: {err}"

    except Exception as e:
        return f"Unexpected Error: {str(e)}"

    finally:
        if 'mydb' in locals() and mydb.is_connected():
            mycursor.close()
            mydb.close()

if __name__ == "__main__":
    file_id = sys.argv[1]  # Get file_id from command line argument
    user_id = sys.argv[2]  # Get user_id from command line argument
    template_id = sys.argv[3]  # Get template_id from command line argument

    summary = summarize_meeting(file_id, user_id, template_id)
    print(summary)
    
# pip install google-generativeai mysql-connector-python (use to import the google and mysql connector)
# pip3 install google-generativeai
# pip3 install mysql-connector-python
import google.generativeai as genai
import mysql.connector
import re

genai.configure(api_key="AIzaSyDgPfeiwOCqlO_bxE4Fmqf0heK9MlMFE_A")
model = genai.GenerativeModel("gemini-1.5-flash")

meeting_transcript = """
0:00 - 0:15 Good morning, everyone. Thanks for joining the kickoff meeting for the website redesign project.

0:15 - 0:30 Let's start with a quick overview of the project goals. Could someone reiterate the key objectives from the client's perspective?

0:30 - 0:45 Certainly. The main goals are to modernize the website's design, improve user experience, enhance mobile responsiveness, and boost SEO performance to drive more leads.

0:45 - 1:00 Thanks. That summarizes it well. Can someone share their initial thoughts on the UX/UI direction?

1:00 - 1:15 I've been reviewing the current site and user feedback. I propose a cleaner, more intuitive layout with improved navigation and a focus on visual storytelling.

1:15 - 1:30 Sounds promising. What's the take on the content strategy for the new site?

1:30 - 1:45 We need to refresh the existing content and create new, engaging content that aligns with the target audience and SEO best practices. We'll focus on clear messaging and compelling calls to action.

1:45 - 2:00 Excellent. From an SEO perspective, what are the key areas we need to address?

2:00 - 2:15 We need to conduct thorough keyword research, optimize site structure, improve page speed, and ensure proper mobile optimization. We’ll also need to implement schema markup.

2:15 - 2:30 Great. From the development side, what are the initial thoughts on the technical implementation?

2:30 - 2:45 We'll use a modern framework and ensure the site is scalable and maintainable. We'll also focus on security best practices.

2:45 - 3:00 We'll set up a robust backend infrastructure and integrate with the client's existing systems. We’ll also ensure smooth data migration.

3:00 - 3:15 Thanks. How do you see the frontend development shaping up?

3:15 - 3:30 I’ll work closely with the UX team to bring the designs to life, ensuring cross-browser compatibility and optimal performance across devices.

3:30 - 3:45 Perfect. And finally, what will be the focus during the testing phase?

3:45 - 4:00 I'll conduct thorough testing across all browsers and devices, focusing on functionality, performance, and usability. I’ll also perform security testing.

4:00 - 4:15 Thanks, everyone. This gives us a solid foundation. We'll schedule follow-up meetings to delve into specific areas. The next step is for the UX and content teams to create initial mockups and content outlines.

4:15 - 4:30 Any questions before we wrap up?

4:30 - 4:35 No, this was very helpful.

4:35 - 4:40 Great. Thanks again, everyone. Have a productive week.
"""


# prompt = f"""Please summarize the following meeting transcript into concise minutes, including attendee,project goals, key discussion, key milestone, clear task allocation for each person, action items and next meeting:

# {meeting_transcript}
# """


prompt = f"""Please summarize the following meeting transcript into concise minutes, including attendee,project goals, key discussion, key milestone, clear task allocation for each person, action items and next meeting, using the format:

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

# Clean up the extracted data by removing unnecessary symbols like '**'
def clean_text(text):
    # Remove asterisks and unnecessary newlines
    cleaned_text = re.sub(r"\*\*|[\n]+", " ", text).strip()
    return cleaned_text

try:
    response = model.generate_content(prompt)
    minutes_text = response.text

    minutes_data = {}

    # Extract the data (same as before)
    date_match = re.search(r"Date:\s*(.*)", minutes_text)
    attendees_match = re.search(r"Attendees:\s*(.*)Project Goal", minutes_text, re.DOTALL)
    goals_match = re.search(r"Project Goals?:\s*(.*)Key Discussion Points", minutes_text, re.DOTALL)
    key_points_match = re.search(r"Key Discussion Points:\s*(.*)Key Milestones:", minutes_text, re.DOTALL)
    milestones_match = re.search(r"Key Milestones:\s*(.*)Task Allocation:", minutes_text, re.DOTALL)
    tasks_match = re.search(r"Task Allocation:\s*(.*)Action Items:", minutes_text, re.DOTALL)
    actions_match = re.search(r"Action Items:\s*(.*)Next Meeting:", minutes_text, re.DOTALL)
    next_meeting_match = re.search(r"Next Meeting:\s*(.*)", minutes_text)

    # Clean up the data by removing unnecessary formatting
    minutes_data["Date"] = clean_text(date_match.group(1)) if date_match else None
    minutes_data["Attendees"] = clean_text(attendees_match.group(1)) if attendees_match else None
    minutes_data["Goals"] = clean_text(goals_match.group(1)) if goals_match else None
    minutes_data["Key Points"] = clean_text(key_points_match.group(1)) if key_points_match else None
    minutes_data["Milestones"] = clean_text(milestones_match.group(1)) if milestones_match else None
    minutes_data["Tasks"] = clean_text(tasks_match.group(1)) if tasks_match else None
    minutes_data["Actions"] = clean_text(actions_match.group(1)) if actions_match else None
    minutes_data["Next Meeting"] = clean_text(next_meeting_match.group(1)) if next_meeting_match else None

    mydb = mysql.connector.connect(
        host="localhost",
        user="root",
        password="",
        database="myapp"
    )
    mycursor = mydb.cursor()

    mycursor.execute("""
    CREATE TABLE IF NOT EXISTS minutes (
        id INT AUTO_INCREMENT PRIMARY KEY,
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
    INSERT INTO minutes (date, attendees, goals, key_points, milestones, tasks, actions, next_meeting, raw_text)
    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    val = (minutes_data["Date"], minutes_data["Attendees"], minutes_data["Goals"], minutes_data["Key Points"], minutes_data["Milestones"], minutes_data["Tasks"], minutes_data["Actions"], minutes_data["Next Meeting"], minutes_text)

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
    if "mydb" in locals() and mydb.is_connected():  # Check if mydb exists before calling is_connected()
        mycursor.close()
        mydb.close()
        print("MySQL connection is closed")

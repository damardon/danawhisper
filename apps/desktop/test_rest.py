import requests
import subprocess
import time
import os
import http.server
import socketserver
import threading

PORT = 8000
AUDIO_FILE = "test_audio.wav"

# Get local IP
import socket
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
try:
    s.connect(('8.8.8.8', 1))
    LOCAL_IP = s.getsockname()[0]
except Exception:
    LOCAL_IP = 'localhost'
finally:
    s.close()

def start_server():
    handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f"Serving at port {PORT}")
        httpd.serve_forever()

# Start HTTP server in a thread
server_thread = threading.Thread(target=start_server, daemon=True)
server_thread.start()

time.sleep(2)  # Wait for server to start

audio_url = f"http://{LOCAL_IP}:{PORT}/{AUDIO_FILE}"
print(f"Requesting transcription for: {audio_url}")

try:
    response = requests.post(
        "http://localhost:3003/transcribe",
        json={"audioUrl": audio_url},
        timeout=30
    )
    print("Response Status:", response.status_code)
    print("Response JSON:", response.json())
except Exception as e:
    print("Error:", e)

# Clean up happens on exit (daemon thread)

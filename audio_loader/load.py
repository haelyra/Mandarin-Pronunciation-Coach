from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager
import json, time, os, requests
import signal
import sys
import threading

# Track downloaded files to avoid duplicates
downloaded_files = set()
driver = None
running = True

def signal_handler(sig, frame):
    global running
    print("\n\n🛑 Shutting down gracefully...")
    running = False
    if driver:
        try:
            driver.quit()
        except:
            pass
    sys.exit(0)

signal.signal(signal.SIGINT, signal_handler)

# Set up Chrome options
chrome_options = Options()
chrome_options.set_capability("goog:loggingPrefs", {"performance": "ALL"})
# Uncomment for headless mode
# chrome_options.add_argument("--headless")

service = Service(ChromeDriverManager().install())

print("🚀 Starting continuous audio downloader...")
print("📌 Browser will stay open - click through the page to trigger audio")
print("📌 Script will automatically download new audio files as they're detected")
print("📌 Press Ctrl+C to stop\n")

# Launch browser once
print("Opening browser...")
driver = webdriver.Chrome(service=service, options=chrome_options)
print("✅ Browser launched")
print("Loading page...")
driver.get("https://chinesehideout.com/pinyin/table.php")
time.sleep(5)  # Wait for page to load

print("\n" + "="*60)
print("🎯 Browser is ready!")
print("="*60)
print("\nYou can now:")
print("  • Click through the page manually to trigger audio")
print("  • Or let the script auto-click elements")
print("  • Script will download audio files automatically")
print("  • Press Ctrl+C when done\n")

# Optional: Auto-click elements (comment out if you want manual clicking only)
auto_click = True  # Set to False to disable auto-clicking

if auto_click:
    print("🤖 Auto-clicking enabled - script will click elements automatically")
    print("Finding clickable elements...")
    cells = []

    # Strategy 1: Look for links in table cells
    cells = driver.find_elements(By.CSS_SELECTOR, "table td a")
    if not cells:
        # Strategy 2: Look for any clickable table cells
        cells = driver.find_elements(By.CSS_SELECTOR, "table td")
        # Filter to cells that might be clickable
        cells = [c for c in cells if c.get_attribute("onclick") or c.find_elements(By.TAG_NAME, "a")]

    if not cells:
        # Strategy 3: Just get all table cells
        cells = driver.find_elements(By.CSS_SELECTOR, "table td")
        print(f"Using all {len(cells)} table cells")

    print(f"Found {len(cells)} elements to click")
    print("Starting auto-clicking (you can still click manually too)...\n")
    
    # Start auto-clicking in background
    def auto_click_loop():
        clicked_count = 0
        for i, c in enumerate(cells):
            if not running:
                break
            try:
                driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", c)
                time.sleep(0.05)
                c.click()
                clicked_count += 1
                if (i + 1) % 50 == 0:
                    print(f"🤖 Auto-clicked {i+1}/{len(cells)} elements...")
                time.sleep(0.1)  # Small delay between clicks
            except Exception:
                if not running:
                    break
                pass
        print(f"\n✅ Auto-clicking complete ({clicked_count} elements clicked)")
    
    # Start auto-clicking in a thread so we can download simultaneously
    click_thread = threading.Thread(target=auto_click_loop, daemon=True)
    click_thread.start()

# Create reference folder
os.makedirs("reference", exist_ok=True)

# Main loop: continuously check for new audio URLs and download them
print("\n📥 Monitoring for audio files...\n")
last_check_time = time.time()
check_interval = 3  # Check for new audio every 3 seconds

while running:
    try:
        # Get performance log entries
        entries = driver.get_log("performance")
        audio_urls = set()

        # Collect all audio URLs from the log
        for entry in entries:
            try:
                msg = json.loads(entry["message"])["message"]
                if msg["method"] == "Network.responseReceived":
                    params = msg["params"]
                    resp = params["response"]
                    mime = resp.get("mimeType", "")
                    url = resp.get("url", "")
                    
                    # Look for audio files
                    if mime.startswith("audio/") or url.endswith((".mp3", ".wav", ".ogg", ".m4a")):
                        audio_urls.add(url)
            except Exception:
                pass

        # Download any new audio files
        if audio_urls:
            new_count = 0
            for url in audio_urls:
                try:
                    # Extract filename from URL
                    fname = url.split("/")[-1].split("?")[0]
                    if not fname or "." not in fname:
                        # Generate filename from URL
                        fname = url.replace("https://", "").replace("http://", "")
                        fname = fname.replace("/", "_").replace("?", "_").replace("&", "_")
                        if not fname.endswith((".mp3", ".wav", ".ogg", ".m4a")):
                            fname += ".mp3"
                    
                    path = os.path.join("reference", fname)
                    
                    # Skip if already downloaded
                    if fname in downloaded_files or os.path.exists(path):
                        if fname not in downloaded_files:
                            downloaded_files.add(fname)
                        continue
                    
                    # Download new file
                    print(f"📥 Downloading {fname}...")
                    r = requests.get(url, timeout=15)
                    r.raise_for_status()
                    
                    with open(path, "wb") as f:
                        f.write(r.content)
                    
                    downloaded_files.add(fname)
                    new_count += 1
                except Exception as e:
                    print(f"  ❌ Failed to download {url}: {e}")
            
            if new_count > 0:
                total_files = len([f for f in os.listdir("reference") if os.path.isfile(os.path.join("reference", f))])
                print(f"✅ Downloaded {new_count} new file(s) | Total: {total_files} files\n")

        # Wait before next check
        time.sleep(check_interval)
        
    except KeyboardInterrupt:
        break
    except Exception as e:
        if running:
            print(f"⚠️  Error: {e}")
            time.sleep(1)

# Cleanup
print("\n\n🛑 Shutting down...")
if driver:
    try:
        driver.quit()
    except:
        pass

total_files = len([f for f in os.listdir("reference") if os.path.isfile(os.path.join("reference", f))])
print(f"✅ Final count: {total_files} files in 'reference/' folder")
print(f"📁 Files are in: {os.path.abspath('reference')}")

const API_BASE_URL = "http://localhost:8080/api";

const urlElement = document.getElementById("url");
const scoreElement = document.getElementById("score");
const reasonElement = document.getElementById("reason");
const classificationElement = document.getElementById("classification");
const resultElement = document.getElementById("result");
const scanButton = document.getElementById("scanButton");

let activeUrl = "";

const pollResults = async (jobId) => {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const response = await fetch(`${API_BASE_URL}/results?jobId=${jobId}`);
    const payload = await response.json();

    if (payload.results?.length) {
      return payload.results[0];
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  throw new Error("Timed out waiting for the scan result.");
};

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  activeUrl = tabs[0]?.url || "";
  urlElement.textContent = activeUrl || "Unable to detect the current tab URL.";
});

scanButton.addEventListener("click", async () => {
  if (!activeUrl) return;

  scanButton.disabled = true;
  scanButton.textContent = "Analyzing...";

  try {
    const response = await fetch(`${API_BASE_URL}/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ urls: [activeUrl] })
    });
    const payload = await response.json();
    const result = await pollResults(payload.jobId);

    scoreElement.textContent = `Risk score: ${result.riskScore}`;
    classificationElement.textContent = result.classification;
    reasonElement.textContent = result.reasons?.[0] || "Composite scan completed.";
    resultElement.classList.remove("hidden");
  } catch (error) {
    scoreElement.textContent = "Risk score: unavailable";
    reasonElement.textContent = error.message || "Unable to scan this website.";
    classificationElement.textContent = "Error";
    resultElement.classList.remove("hidden");
  } finally {
    scanButton.disabled = false;
    scanButton.textContent = "Analyze Website";
  }
});


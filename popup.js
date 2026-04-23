document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('adForm');
  const statusDiv = document.getElementById('status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusDiv.textContent = '';
    statusDiv.className = '';

    // Gather form data
    const formData = {
      productName: document.getElementById('productName').value,
      style: document.getElementById('style').value,
      modelGender: document.getElementById('modelGender').value,
      voice: document.getElementById('voice').value,
      cameraAngle: document.getElementById('cameraAngle').value,
      script: document.getElementById('script').value
    };

    // Construct the detailed prompt
    let promptParts = [
      `Generate a highly detailed, premium-quality commercial video advertisement.`,
      `Product Name: "${formData.productName}".`,
      `Visual Style and Lighting: ${formData.style}.`,
      `Overall Tone and Mood: ${formData.voice}.`,
      `Camera Work and Composition: ${formData.cameraAngle}.`
    ];

    if (formData.modelGender !== 'none') {
      promptParts.push(`Talent/Model: The scene features a ${formData.modelGender} interacting with the product naturally, enhancing the premium feel.`);
    }

    if (formData.script.trim() !== '') {
      promptParts.push(`Narrative/Action: The visual sequence should represent the following concept or script: "${formData.script}". Ensure the pacing and visuals match this storyline perfectly.`);
    }
    
    promptParts.push(`Technical requirements: 8k resolution, ultra-detailed textures, perfect color grading, masterpiece commercial quality.`);

    const finalPrompt = promptParts.join(' ');
    
    // สำเนา (Copy) ข้อความเก็บไว้ใน Clipboard ของเครื่องผู้ใช้
    try {
      await navigator.clipboard.writeText(finalPrompt);
    } catch (err) {
      console.warn('ไม่สามารถ Copy ลง Clipboard ได้:', err);
    }

    const messagePayload = {
      action: 'generateAd',
      prompt: finalPrompt,
      settings: formData
    };

    try {
      // Get the active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      // Check if we are on a labs.google page
      if (tab.url && tab.url.includes('labs.google')) {
        chrome.tabs.sendMessage(tab.id, messagePayload, (response) => {
          if (chrome.runtime.lastError) {
            statusDiv.textContent = 'Error: Make sure you are on the Google Labs Flow page and refresh it.';
            statusDiv.className = 'error';
          } else if (response && response.success) {
            statusDiv.textContent = 'Successfully sent to Flow!';
          } else {
            statusDiv.textContent = 'Failed to inject. See console.';
            statusDiv.className = 'error';
          }
        });
      } else {
        statusDiv.textContent = 'Please navigate to Google Labs Flow first.';
        statusDiv.className = 'error';
      }
    } catch (err) {
      statusDiv.textContent = 'An error occurred.';
      statusDiv.className = 'error';
      console.error(err);
    }
  });
});

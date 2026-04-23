document.addEventListener('DOMContentLoaded', () => {
  const statusDiv = document.getElementById('status');

  async function handleGeneration(type) {
    statusDiv.textContent = '';
    statusDiv.className = '';

    // Gather form data
    const formData = {
      productName: document.getElementById('productName').value,
      style: document.getElementById('style').value,
      modelGender: document.getElementById('modelGender').value,
      voice: document.getElementById('voice').value,
      aspectRatio: document.getElementById('aspectRatio').value,
      numClips: document.getElementById('numClips').value,
      cameraAngle: document.getElementById('cameraAngle').value,
      script: document.getElementById('script').value
    };

    let promptParts = [];
    
    if (type === 'image') {
      promptParts = [
        `High quality still image generation.`,
        `Subject: A product called "${formData.productName}".`,
        `Visual Style and Lighting: ${formData.style}.`,
        `Overall Tone and Mood: ${formData.voice}.`
      ];

      if (formData.modelGender !== 'none') {
        promptParts.push(`The scene features a ${formData.modelGender} interacting with the product naturally, enhancing the premium feel.`);
      }

      if (formData.script.trim() !== '') {
        promptParts.push(`Concept: "${formData.script}".`);
      }
      
      promptParts.push(`Technical requirements: 8k resolution, masterpiece quality photography.`);
      
    } else if (type === 'video') {
      promptParts = [
        `Generate a highly detailed, premium-quality commercial video advertisement using the provided reference image.`,
        `Product Name: "${formData.productName}".`,
        `Visual Style and Lighting: ${formData.style}.`,
        `Overall Tone and Mood: ${formData.voice}.`,
        `Camera Work and Composition: ${formData.cameraAngle}.`
      ];

      if (formData.modelGender !== 'none') {
        promptParts.push(`Talent/Model: The scene features a ${formData.modelGender} interacting with the product naturally, maintaining consistency with the reference image.`);
      }

      if (formData.script.trim() !== '') {
        promptParts.push(`Narrative/Action: The visual sequence should represent the following concept or script: "${formData.script}". Ensure the pacing and visuals match this storyline perfectly.`);
      }
      
      promptParts.push(`Technical requirements: 8k resolution, ultra-detailed textures, perfect color grading, cinematic motion, masterpiece commercial quality.`);
    }

    const finalPrompt = promptParts.join(' ');
    
    try {
      await navigator.clipboard.writeText(finalPrompt);
    } catch (err) {
      console.warn('ไม่สามารถ Copy ลง Clipboard ได้:', err);
    }

    const messagePayload = {
      action: type === 'image' ? 'generateImage' : 'generateVideo',
      prompt: finalPrompt,
      settings: formData
    };

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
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
  }

  document.getElementById('generateImageBtn').addEventListener('click', () => handleGeneration('image'));
  document.getElementById('generateVideoBtn').addEventListener('click', () => handleGeneration('video'));
});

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
      aspectRatio: document.getElementById('aspectRatio').value,
      numClips: document.getElementById('numClips').value,
      cameraAngle: document.getElementById('cameraAngle').value,
      script: document.getElementById('script').value
    };

    // 1. Construct Image Prompt
    let imagePromptParts = [
      `High quality still image generation.`,
      `Subject: A product called "${formData.productName}".`,
      `Visual Style and Lighting: ${formData.style}.`,
      `Overall Tone and Mood: ${formData.voice}.`
    ];

    if (formData.modelGender === 'custom character') {
      imagePromptParts.push(`The scene features the character provided in the reference image holding and presenting the product naturally, making it the center of attention and enhancing the premium feel.`);
    } else if (formData.modelGender !== 'none') {
      imagePromptParts.push(`The scene features a ${formData.modelGender} holding and presenting the product naturally, making it the center of attention and enhancing the premium feel.`);
    }

    if (formData.script.trim() !== '') {
      imagePromptParts.push(`Concept: "${formData.script}".`);
    }
    
    imagePromptParts.push(`Technical requirements: 8k resolution, masterpiece quality photography.`);
    
    // 2. Construct Video Prompt
    let videoPromptParts = [
      `Generate a highly detailed, premium-quality commercial video advertisement using the provided reference image.`,
      `Product Name: "${formData.productName}".`,
      `Visual Style and Lighting: ${formData.style}.`,
      `Overall Tone and Mood: ${formData.voice}.`,
      `Camera Work and Composition: ${formData.cameraAngle}.`
    ];

    if (formData.modelGender === 'custom character') {
      videoPromptParts.push(`Talent/Model: The scene features the custom character from the reference image interacting with the product naturally, maintaining perfect consistency.`);
    } else if (formData.modelGender !== 'none') {
      videoPromptParts.push(`Talent/Model: The scene features a ${formData.modelGender} interacting with the product naturally, maintaining consistency with the reference image.`);
    }

    if (formData.script.trim() !== '') {
      videoPromptParts.push(`Narrative/Action: The visual sequence should represent the following concept or script: "${formData.script}". Ensure the pacing and visuals match this storyline perfectly.`);
    }
    
    videoPromptParts.push(`Technical requirements: 8k resolution, ultra-detailed textures, perfect color grading, cinematic motion, masterpiece commercial quality.`);

    const finalImagePrompt = imagePromptParts.join(' ');
    const finalVideoPrompt = videoPromptParts.join(' ');
    
    try {
      await navigator.clipboard.writeText(finalVideoPrompt); // Copy video prompt to clipboard as fallback
    } catch (err) {
      console.warn('ไม่สามารถ Copy ลง Clipboard ได้:', err);
    }

    const messagePayload = {
      action: 'generateBoth',
      imagePrompt: finalImagePrompt,
      videoPrompt: finalVideoPrompt,
      settings: formData
    };

    try {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (tab && tab.url && tab.url.includes('labs.google')) {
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

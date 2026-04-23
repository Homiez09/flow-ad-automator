document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('adForm');
  const statusDiv = document.getElementById('status');

  // ดักฟังข้อความจาก Content Script
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateStatus') {
      statusDiv.textContent = request.message;
      statusDiv.className = ''; // ล้างคลาส error
    }
  });

  // จัดการการแสดงผลช่องระบุฉากหลังเอง
  const backgroundSelect = document.getElementById('background');
  const customBackgroundInput = document.getElementById('customBackground');
  
  backgroundSelect.addEventListener('change', () => {
    if (backgroundSelect.value === 'other') {
      customBackgroundInput.style.display = 'block';
    } else {
      customBackgroundInput.style.display = 'none';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusDiv.textContent = '';
    statusDiv.className = '';

    // Gather form data
    const backgroundValue = backgroundSelect.value === 'other' ? customBackgroundInput.value : backgroundSelect.value;
    
    const formData = {
      productName: document.getElementById('productName').value,
      style: document.getElementById('style').value,
      background: backgroundValue,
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
      `Setting/Background: ${formData.background}.`,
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
      `Setting/Background: ${formData.background}.`,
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
        
        // ฟังก์ชันช่วยส่งข้อความ
        const sendMessage = () => {
          chrome.tabs.sendMessage(tab.id, messagePayload, (response) => {
            if (chrome.runtime.lastError) {
              statusDiv.textContent = 'Error: ไม่สามารถเชื่อมต่อกับหน้าเว็บได้ กรุณารีเฟรชหน้าเว็บอีกครั้ง';
              statusDiv.className = 'error';
              console.error(chrome.runtime.lastError);
            } else if (response && response.success) {
              statusDiv.textContent = 'ส่งคำสั่งไปยัง Flow สำเร็จ!';
            } else {
              statusDiv.textContent = 'เกิดข้อผิดพลาดในการทำงาน ดูรายละเอียดใน Console';
              statusDiv.className = 'error';
            }
          });
        };

        // ตรวจสอบว่า Content Script ทำงานอยู่หรือไม่ ถ้าไม่ ให้ Inject เข้าไปใหม่เลย (ไม่ต้องให้ผู้ใช้กด F5)
        chrome.tabs.sendMessage(tab.id, { action: "ping" }, (response) => {
           if (chrome.runtime.lastError) {
               console.log("Content script not found. Injecting dynamically...");
               chrome.scripting.executeScript({
                   target: { tabId: tab.id },
                   files: ['content.js']
               }, () => {
                   if (chrome.runtime.lastError) {
                       statusDiv.textContent = 'Error: ไม่สามารถ Inject สคริปต์ได้';
                       statusDiv.className = 'error';
                   } else {
                       // รอแปบนึงให้สคริปต์รันเสร็จแล้วค่อยส่งคำสั่ง
                       setTimeout(sendMessage, 500);
                   }
               });
           } else {
               // มี Content script อยู่แล้ว ส่งคำสั่งได้เลย
               sendMessage();
           }
        });

      } else {
        statusDiv.textContent = 'กรุณาเปิดหน้าเว็บ Google Labs Flow ก่อนใช้งาน';
        statusDiv.className = 'error';
      }
    } catch (err) {
      statusDiv.textContent = 'เกิดข้อผิดพลาดในระบบ';
      statusDiv.className = 'error';
      console.error(err);
    }
  });
});

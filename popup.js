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
    const modelAction = document.getElementById('modelAction').value;
    const productName = document.getElementById('productName').value;
    let userScript = document.getElementById('script').value.trim();

    // Auto-Script Generation in Thai if empty
    if (userScript === '') {
      const adSlogans = [
        `สัมผัสประสบการณ์ใหม่กับ ${productName} ที่คุณต้องหลงรัก`,
        `${productName} เคล็ดลับความดูดีที่ส่งตรงถึงมือคุณ`,
        `ยกระดับความมั่นใจในแบบที่เป็นคุณด้วย ${productName}`,
        `ความลับของความสวยที่ใครๆ ก็ทัก... ต้อง ${productName}`,
        `เปลี่ยนวันธรรมดาให้พิเศษกว่าเดิมด้วย ${productName}`
      ];
      userScript = adSlogans[Math.floor(Math.random() * adSlogans.length)];
      console.log('Auto-generated Thai Script:', userScript);
    }
    
    const formData = {
      productName: productName,
      style: document.getElementById('style').value,
      background: backgroundValue,
      modelGender: document.getElementById('modelGender').value,
      modelAction: modelAction,
      voice: document.getElementById('voice').value,
      aspectRatio: document.getElementById('aspectRatio').value,
      numClips: document.getElementById('numClips').value,
      cameraAngle: document.getElementById('cameraAngle').value,
      script: userScript
    };

    // 1. Construct Pro-Grade Image Prompt
    let imagePromptParts = [
      `High-end commercial advertisement photography, masterpiece quality.`,
      `Subject: A ${formData.modelGender} ${formData.modelAction}.`,
      `Product: The main focus is the "${formData.productName}" which is held clearly and prominently.`,
      `Visual Style: ${formData.style}.`,
      `Environment: ${formData.background}.`,
      `Atmosphere: ${formData.voice}, professional studio-grade lighting, cinematic color grading.`,
      `Technical: photorealistic, sharp focus, refined textures, subsurface scattering for skin, soft shadows.`
    ];

    if (formData.modelGender === 'custom character') {
      imagePromptParts[1] = `Subject: The specific character provided in the reference image ${formData.modelAction}.`;
    }

    // 2. Construct Pro-Grade Video Prompt (with refined Script inclusion)
    let videoPromptParts = [
      `Cinematic commercial video ad with professional motion design, masterpiece visuals.`,
      `Action: The ${formData.modelGender} is ${formData.modelAction} with premium fluid movement.`,
      `Camera: ${formData.cameraAngle}, smooth and controlled cinematography.`,
      `Production: Ultra-detailed textures, blockbuster ad production quality, cinematic lighting.`,
      `Voiceover context: The scene conveys a professional Thai message: "${formData.script}".`
    ];

    if (formData.modelGender === 'custom character') {
      videoPromptParts[1] = `Action: The custom character from the reference image is ${formData.modelAction} with premium fluid movement.`;
    }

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

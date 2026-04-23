// content.js - Runs in the context of the Google Labs Flow webpage

const SELECTORS = {
  // ตัวค้นหาช่องกรอกข้อความ (Slate.js Editor)
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  // ปุ่มเปิดเมนูตั้งค่า (อ้างอิงจาก aria-haspopup="menu" ที่อยู่ใกล้ๆ ปุ่มสร้าง)
  settingsButton: 'button[aria-haspopup="menu"]',
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateImage' || request.action === 'generateVideo') {
    console.log(`Flow Ad Automator: ได้รับคำสั่ง ${request.action}`, request);
    
    // ทำงานแบบ Async
    injectAndGenerate(request.action, request.prompt, request.settings).then(success => {
        sendResponse({ success: success });
    });
    
    return true;
  }
});

// ฟังก์ชันช่วยหาปุ่มจากข้อความข้างใน
function findElementByText(selector, textToFind) {
  const elements = document.querySelectorAll(selector);
  for (let el of elements) {
    if (el.textContent && el.textContent.includes(textToFind)) {
      return el;
    }
  }
  return null;
}

// ฟังก์ชันหน่วงเวลา
const delay = (ms) => new Promise(res => setTimeout(res, ms));

async function injectAndGenerate(actionType, promptText, settings) {
  try {
    console.log(`กำลังพิมพ์ Prompt สำหรับ ${actionType}...`);
    // 1. หาช่องกรอกข้อความ (Editor)
    const editor = document.querySelector(SELECTORS.promptEditor);

    if (!editor) {
      alert('ไม่พบช่องกรอกข้อความ กรุณาตรวจสอบว่าอยู่ในหน้าต่างที่มีช่องแชท/ช่องใส่ Prompt');
      return false;
    }

    // 2. จำลองการคลิกและใส่ข้อความให้เหมือนคนจริงๆ (สำหรับ Slate.js)
    editor.focus();
    
    // จำลองการใช้เมาส์คลิกเพื่อล้างสถานะ Placeholder
    editor.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    editor.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    editor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

    await delay(200); // รอให้ Editor ตื่นตัว

    // ลบข้อความเก่า (ถ้ามี)
    document.execCommand('selectAll', false, null);
    document.execCommand('delete', false, null);

    // จำลองการ Paste ข้อความลงไป
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', promptText);
    const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dataTransfer
    });
    editor.dispatchEvent(pasteEvent);

    // จำลอง Event เพิ่มเติมเพื่อให้แน่ใจว่า React รับรู้การเปลี่ยนแปลง
    const beforeInputEvent = new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: promptText
    });
    editor.dispatchEvent(beforeInputEvent);

    // สำรอง: พิมพ์ข้อความตรงๆ และยิง input event
    if (editor.textContent.trim() === '') {
       document.execCommand('insertText', false, promptText);
       editor.dispatchEvent(new Event('input', { bubbles: true }));
    }

    await delay(500); // รอให้ UI อัปเดตข้อความ

    // 3. จัดการตั้งค่าผ่านปุ่ม Popup Menu
    console.log('กำลังเปิดเมนูตั้งค่า...');
    // หาปุ่มตั้งค่า (ปุ่มที่มี aria-haspopup="menu")
    const allPopupButtons = document.querySelectorAll(SELECTORS.settingsButton);
    let settingsBtn = null;
    
    // เอาปุ่มสุดท้ายที่เจอ ซึ่งมักจะเป็นปุ่มตั้งค่าที่อยู่ติดกับปุ่มส่งใน UI แบบนี้
    if (allPopupButtons.length > 0) {
      settingsBtn = allPopupButtons[allPopupButtons.length - 1];
    }

    if (settingsBtn) {
        settingsBtn.click();
        console.log('เปิดเมนูตั้งค่าแล้ว รอเมนูแสดงผล...');
        await delay(1200); // รอให้เมนู Pop-up (Radix UI) เด้งขึ้นมาและ render เต็มที่
        
        if (actionType === 'generateImage') {
            console.log('กำลังสลับไปโหมด สร้างรูปภาพ');
            const imageTab = findElementByText('[role="tab"]', 'รูปภาพ');
            if (imageTab) {
                imageTab.click();
                await delay(500);
            }
        } else if (actionType === 'generateVideo') {
            console.log('กำลังสลับไปโหมด สร้างวิดีโอ');
            const videoTab = findElementByText('[role="tab"]', 'วิดีโอ');
            if (videoTab) {
                videoTab.click();
                await delay(500);
            }

            // ตั้งค่า Aspect Ratio และ จำนวนคลิป เฉพาะโหมดวิดีโอ
            if (settings.aspectRatio) {
              console.log('กำลังหาสัดส่วนภาพ:', settings.aspectRatio);
              let ratioOption = findElementByText('[role="tab"], button', settings.aspectRatio);
              if (ratioOption) {
                ratioOption.click();
                await delay(500);
              }
            }

            if (settings.numClips) {
              const clipText = 'x' + settings.numClips.toString();
              console.log('กำลังหาจำนวนคลิป:', clipText);
              let clipOption = findElementByText('[role="tab"], button', clipText);
              if (clipOption) {
                 clipOption.click();
                 await delay(500);
              }
            }
        }

        // กด ESC เพื่อปิด Radix UI Menu
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        await delay(500);

    } else {
      console.log('ไม่พบปุ่มเปิดเมนูตั้งค่า ข้ามขั้นตอนการตั้งค่า');
    }

    // 6. จำลองการกด Enter ในช่อง Editor เพื่อส่งคำสั่ง
    console.log('กำลังกด Enter...');
    editor.focus();
    await delay(300);

    if (actionType === 'generateImage') {
      // ปล่อยให้กด Enter ได้เลยสำหรับโหมดรูปภาพ (ฟรี)
      const enterDown = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
      const enterPress = new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
      const enterUp = new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
      
      editor.dispatchEvent(enterDown);
      editor.dispatchEvent(enterPress);
      editor.dispatchEvent(enterUp);
      console.log(`Flow Ad Automator: ส่งคำสั่ง ${actionType} เรียบร้อย!`);
    } else {
      // โหมดวิดีโอ ให้รอคนกดเอง (เพื่อป้องกันเครดิตหมด)
      console.log(`Flow Ad Automator: วาง Prompt สำหรับวิดีโอสำเร็จ (ข้ามการกด Enter เพื่อเซฟเครดิต)`);
    }
    
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

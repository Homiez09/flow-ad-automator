// content.js - Runs in the context of the Google Labs Flow webpage

const SELECTORS = {
  // ตัวค้นหาช่องกรอกข้อความ (Slate.js Editor)
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  // ปุ่มเปิดเมนูตั้งค่า (อ้างอิงจาก aria-haspopup="menu" ที่อยู่ใกล้ๆ ปุ่มสร้าง)
  settingsButton: 'button[aria-haspopup="menu"]',
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateBoth') {
    console.log(`Flow Ad Automator: ได้รับคำสั่ง ${request.action}`, request);
    
    // ทำงานแบบ Async
    injectAndGenerateBoth(request.imagePrompt, request.videoPrompt, request.settings).then(success => {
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

// ฟังก์ชันช่วยพิมพ์ข้อความลง Slate.js
async function pasteTextToSlate(editor, promptText) {
    editor.focus();
    editor.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    editor.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    editor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    await delay(200);

    document.execCommand('selectAll', false, null);
    document.execCommand('delete', false, null);

    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', promptText);
    const pasteEvent = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dataTransfer });
    editor.dispatchEvent(pasteEvent);

    const beforeInputEvent = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: promptText });
    editor.dispatchEvent(beforeInputEvent);

    if (editor.textContent.trim() === '') {
       document.execCommand('insertText', false, promptText);
       editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await delay(500);
}

// ฟังก์ชันช่วยสลับโหมดในเมนู
async function switchMenuMode(modeName, settings = null) {
    const allPopupButtons = document.querySelectorAll(SELECTORS.settingsButton);
    let settingsBtn = null;
    
    if (allPopupButtons.length > 0) {
      settingsBtn = allPopupButtons[allPopupButtons.length - 1];
    }

    if (settingsBtn) {
        settingsBtn.click();
        await delay(1200); // รอเมนูเด้ง
        
        const tab = findElementByText('[role="tab"]', modeName);
        if (tab) {
            tab.click();
            await delay(500);
        }

        if (modeName === 'วิดีโอ' && settings) {
            if (settings.aspectRatio) {
              let ratioOption = findElementByText('[role="tab"], button', settings.aspectRatio);
              if (ratioOption) { ratioOption.click(); await delay(500); }
            }
            if (settings.numClips) {
              const clipText = 'x' + settings.numClips.toString();
              let clipOption = findElementByText('[role="tab"], button', clipText);
              if (clipOption) { clipOption.click(); await delay(500); }
            }
        }
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        await delay(500);
    }
}

async function injectAndGenerateBoth(imagePrompt, videoPrompt, settings) {
  try {
    const editor = document.querySelector(SELECTORS.promptEditor);
    if (!editor) {
      alert('ไม่พบช่องกรอกข้อความ');
      return false;
    }

    // ==== PART 1: สร้างรูปภาพ ====
    console.log('เริ่ม Part 1: ส่งคำสั่งสร้างรูปภาพ');
    await switchMenuMode('รูปภาพ');
    await pasteTextToSlate(editor, imagePrompt);
    
    // กด Enter ให้เลยสำหรับรูปภาพ
    editor.focus();
    await delay(300);
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    editor.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    editor.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    
    console.log('ส่งคำสั่งสร้างรูปภาพเรียบร้อย รอ 2 วินาทีก่อนเตรียมคำสั่งวิดีโอ...');
    await delay(2000); // รอให้ระบบเคลียร์แชทบ็อกซ์

    // ==== PART 2: เตรียมวิดีโอ ====
    console.log('เริ่ม Part 2: เตรียมคำสั่งและตั้งค่าวิดีโอรอไว้');
    await switchMenuMode('วิดีโอ', settings);
    await pasteTextToSlate(editor, videoPrompt);
    
    console.log('Flow Ad Automator: ทำงานครบ 2 Flow! (รอผู้ใช้ลากรูปและกด Enter เอง)');
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

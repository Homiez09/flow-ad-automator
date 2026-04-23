// content.js - Runs in the context of the Google Labs Flow webpage

const SELECTORS = {
  // ตัวค้นหาช่องกรอกข้อความ (Slate.js Editor)
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  // ปุ่มเปิดเมนูตั้งค่า (อ้างอิงจาก aria-haspopup="menu" ที่อยู่ใกล้ๆ ปุ่มสร้าง)
  settingsButton: 'button[aria-haspopup="menu"]',
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateAd') {
    console.log('Flow Ad Automator: ได้รับคำสั่งสร้างโฆษณา', request);
    
    // ทำงานแบบ Async
    injectAndGenerate(request.prompt, request.settings).then(success => {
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

async function injectAndGenerate(promptText, settings) {
  try {
    console.log('กำลังพิมพ์ Prompt...');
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

    // จำลองการ Paste ข้อความลงไป (Slate.js จะรับรู้การ Paste ได้ดีที่สุด)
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

    // 6. จำลองการกด Enter ในช่อง Editor เพื่อส่งคำสั่ง
    console.log('กำลังกด Enter...');
    
    // ดึง Focus กลับมาที่ Editor ก่อน (เพราะหลังจากกดเมนูตั้งค่า Focus อาจจะหลุดไป)
    editor.focus();
    await delay(300);

    // จำลองการกดคีย์ Enter ทั้ง 3 จังหวะ (คอมเมนต์ไว้ก่อนเพื่อกันเครดิตหมด)
    /*
    const enterDown = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
    const enterPress = new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
    const enterUp = new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
    
    editor.dispatchEvent(enterDown);
    editor.dispatchEvent(enterPress);
    editor.dispatchEvent(enterUp);
    */
    
    console.log('Flow Ad Automator: วาง Prompt และตั้งค่าสำเร็จ (ข้ามการกด Enter)');
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

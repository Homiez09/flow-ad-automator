// content.js - Runs in the context of the Google Labs Flow webpage

const SELECTORS = {
  // ตัวค้นหาช่องกรอกข้อความ (Slate.js Editor)
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  // ปุ่มเปิดเมนูตั้งค่า (อ้างอิงจาก aria-haspopup="menu" ที่อยู่ใกล้ๆ ปุ่มสร้าง)
  settingsButton: 'button[aria-haspopup="menu"]',
};

const SELECTORS = {
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  settingsButton: 'button[aria-haspopup="menu"]',
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateBoth') {
    console.log(`Flow Ad Automator: ได้รับคำสั่งเริ่มต้น Automation`, request);
    runCompleteAutomation(request.imagePrompt, request.videoPrompt, request.settings)
      .then(success => sendResponse({ success: success }));
    return true;
  }
});

const delay = (ms) => new Promise(res => setTimeout(res, ms));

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
    editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dataTransfer }));
    editor.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: promptText }));
    if (editor.textContent.trim() === '') {
       document.execCommand('insertText', false, promptText);
       editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await delay(500);
}

async function pressEnter(editor) {
    editor.focus();
    await delay(200);
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    editor.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    editor.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    await delay(500);
}

async function openMenu() {
    const allPopupButtons = document.querySelectorAll(SELECTORS.settingsButton);
    if (allPopupButtons.length > 0) {
      const btn = allPopupButtons[allPopupButtons.length - 1];
      btn.click();
      await delay(1200); // รอเมนูเด้ง
      return true;
    }
    return false;
}

function findElementByAriaControlsIncludes(substring) {
    const elements = document.querySelectorAll('[aria-controls]');
    for (let el of elements) {
        if (el.getAttribute('aria-controls').includes(substring)) {
            return el;
        }
    }
    return null;
}

async function runCompleteAutomation(imagePrompt, videoPrompt, settings) {
  try {
    const editor = document.querySelector(SELECTORS.promptEditor);
    if (!editor) {
      alert('ไม่พบช่องกรอกข้อความ กรุณาอัปโหลดรูปภาพก่อนเริ่มใช้งาน');
      return false;
    }

    // ==== PHASE 1: CREATE IMAGE ====
    console.log('--- PHASE 1: สั่งสร้างรูปภาพ ---');
    await openMenu();
    
    // เลือกแท็บรูปภาพ
    const imageTab = findElementByAriaControlsIncludes('-content-IMAGE');
    if (imageTab) { imageTab.click(); await delay(500); }

    // เลือกสัดส่วน (ตอนสร้างรูป ใช้ค่า default คือ 1:1 แต่นี่ปรับตามที่คุณขอคือตาม -content-1)
    // แต่จริงๆ สัดส่วนควรใช้ของ PORTRAIT
    const portraitBtn = findElementByAriaControlsIncludes('-content-PORTRAIT');
    if (portraitBtn) { portraitBtn.click(); await delay(400); }

    // เลือก x1 เสมอสำหรับรูป
    const clip1Btn = findElementByAriaControlsIncludes('-content-1');
    if (clip1Btn) { clip1Btn.click(); await delay(400); }

    // ปิดเมนู
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await delay(600);

    // ใส่ Prompt รูปและกด Enter
    await pasteTextToSlate(editor, imagePrompt);
    console.log('กด Enter เพื่อสร้างรูป...');
    await pressEnter(editor);

    // ==== PHASE 2: WAIT & ANIMATE ====
    console.log('--- PHASE 2: รอรูปสร้างเสร็จแล้วทำให้เคลื่อนไหว ---');
    
    let generatedImageContainer = null;
    let attempts = 0;
    const MAX_ATTEMPTS = 60; // รอสูงสุด 60 * 3วิ = 3 นาที

    while (!generatedImageContainer && attempts < MAX_ATTEMPTS) {
        await delay(3000);
        console.log(`กำลังรอรูป... (${attempts + 1}/${MAX_ATTEMPTS})`);
        
        // หากล่องผลลัพธ์ใหม่ล่าสุด (เดาว่ามันจะโผล่มาเป็น container ใหญ่ๆ)
        // ใช้ class .sc-5bf38169-0 หรือเช็คว่ามีรูปที่โหลดเสร็จ
        const resultGrids = document.querySelectorAll('div[data-tile-id]');
        
        // ตรวจสอบว่ามีกล่องผลลัพธ์ใหม่โผล่มา (เช็คว่ามีรูปภาพที่โหลด src มาใหม่)
        // เนื่องจากหา class เจาะจงยาก เราจะเช็คว่ามีกล่อง 3-dots โผล่มาในแชทล่าสุดไหม
        const all3DotMenus = document.querySelectorAll('div.sc-1046f06c-3, div.sc-1046f06c-0 > div[style*="opacity"]');
        if (all3DotMenus.length > 0) {
            // สมมติว่าอันสุดท้ายคืออันล่าสุดที่เพิ่งสร้างเสร็จ
            const latestMenuContainer = all3DotMenus[all3DotMenus.length - 1];
            
            // ตรวจสอบว่ามันเป็นของรูปภาพ (ไม่ใช่ของวิดีโอเก่า)
            const parentTile = latestMenuContainer.closest('[data-tile-id]');
            if (parentTile && parentTile.querySelector('img')) {
                 generatedImageContainer = latestMenuContainer;
                 break;
            }
        }
        attempts++;
    }

    if (!generatedImageContainer) {
        console.error('รอรูปภาพนานเกินไป หรือหาปุ่ม 3 จุดไม่เจอ (หมดเวลา 3 นาที)');
        alert('รอนานเกินไป ระบบหาปุ่มทำให้เป็นภาพเคลื่อนไหวไม่เจอ กรุณาทำต่อด้วยตัวเองครับ');
        return false;
    }

    console.log('พบรูปภาพใหม่แล้ว! กำลังกดจุด 3 จุด...');
    // จำลอง Hover ถ้าจำเป็น
    generatedImageContainer.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await delay(300);
    generatedImageContainer.click();
    await delay(1000); // รอเมนู Dropdown เปิด

    console.log('กำลังหาคำว่า ทำให้เป็นภาพเคลื่อนไหว...');
    const dropdownItems = document.querySelectorAll('[role="menuitem"]');
    let animateBtn = null;
    for (let item of dropdownItems) {
        if (item.textContent.includes('ทำให้เป็นภาพเคลื่อนไหว')) {
            animateBtn = item;
            break;
        }
    }

    if (animateBtn) {
        animateBtn.click();
        console.log('คลิก "ทำให้เป็นภาพเคลื่อนไหว" สำเร็จ! รอมันโหลดเข้าช่องแชท...');
        await delay(2000); // รอให้มันโยนรูปเข้าไปในกล่องแชท
    } else {
         console.error('ไม่พบปุ่ม "ทำให้เป็นภาพเคลื่อนไหว" ในเมนู');
         alert('ไม่พบตัวเลือกทำให้เคลื่อนไหว กรุณากดด้วยตัวเอง');
         return false;
    }

    // ==== PHASE 3: CREATE VIDEO ====
    console.log('--- PHASE 3: ตั้งค่าวิดีโอและวาง Prompt ---');
    await openMenu();
    
    // เลือกแท็บวิดีโอ
    const videoTab = findElementByAriaControlsIncludes('-content-VIDEO');
    if (videoTab) { videoTab.click(); await delay(500); }

    // เลือกสัดส่วนภาพ
    let targetRatioId = settings.aspectRatio === 'landscape' ? '-content-LANDSCAPE' : '-content-PORTRAIT';
    const ratioBtn = findElementByAriaControlsIncludes(targetRatioId);
    // หาแนวนอน/แนวตั้ง ไม่เจอ ให้ลองหาตัวที่คล้ายๆ กัน
    if (ratioBtn) { ratioBtn.click(); await delay(400); }

    // เลือกจำนวนคลิป
    const targetClipId = `-content-${settings.numClips}`;
    const clipBtn = findElementByAriaControlsIncludes(targetClipId);
    if (clipBtn) { clipBtn.click(); await delay(400); }

    // ปิดเมนู
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await delay(600);

    // ใส่ Prompt วิดีโอ
    await pasteTextToSlate(editor, videoPrompt);
    console.log('วาง Prompt วิดีโอสำเร็จ! รอกด Enter เพื่อเซฟเครดิต');
    
    // (คอมเมนต์ไว้เหมือนเดิม ไม่ให้กด Enter)
    // await pressEnter(editor);

    console.log('🎉 Automation สำเร็จครบถ้วน!');
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

// content.js - Runs in the context of the Google Labs Flow webpage

const SELECTORS = {
  // ตัวค้นหาช่องกรอกข้อความ (Slate.js Editor)
  promptEditor: 'div[data-slate-editor="true"][contenteditable="true"]',
  // ปุ่มเปิดเมนูตั้งค่า (อ้างอิงจาก aria-haspopup="menu" ที่อยู่ใกล้ๆ ปุ่มสร้าง)
  settingsButton: 'button[aria-haspopup="menu"]',
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'ping') {
     sendResponse({ success: true, message: 'pong' });
     return true;
  }
  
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
        let settingsBtn = null;
        // ไล่หาจากหลังมาหน้า เพื่อหาปุ่มที่น่าจะเป็นปุ่มตั้งค่าวิดีโอ/รูปภาพ
        for (let i = allPopupButtons.length - 1; i >= 0; i--) {
            const btn = allPopupButtons[i];
            const text = btn.textContent || "";
            // ปุ่มนี้มักจะมีคำว่า รูปภาพ, วิดีโอ หรือมีไอคอนครอบ
            if (text.includes('วิดีโอ') || text.includes('รูปภาพ') || btn.querySelector('i.google-symbols')) {
                settingsBtn = btn;
                break;
            }
        }
        
        // ถ้าหาไม่เจอ ให้ใช้ปุ่มที่มี aria-haspopup="menu" อันสุดท้ายแทน
        if (!settingsBtn) settingsBtn = allPopupButtons[allPopupButtons.length - 1];

        console.log('พบปุ่มตั้งค่าแล้ว ทำการจำลองการคลิกแบบสมจริง...', settingsBtn);
        // การคลิกปุ่มของ Radix UI หรือเว็บที่ซับซ้อน มักต้องจำลอง Event ให้เหมือนเมาส์จริงๆ
        settingsBtn.focus();
        settingsBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window }));
        settingsBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
        settingsBtn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, view: window }));
        settingsBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
        settingsBtn.click();
        
        await delay(1500); // รอเมนูเด้ง (เพิ่มเวลาเผื่อแอนิเมชัน)
        return true;
    }
    console.error('ไม่พบปุ่มตั้งค่า (aria-haspopup="menu") ในหน้าเว็บ');
    return false;
}

function findElementByAriaControlsExactSuffix(suffix) {
    // ดึงปุ่มที่มี aria-controls ทั้งหมดมาก่อน
    const elements = Array.from(document.querySelectorAll('[aria-controls]'));
    
    // หาปุ่มที่ลงท้ายด้วย suffix เป๊ะๆ ก่อน
    let exactMatches = elements.filter(el => {
        const ariaVal = el.getAttribute('aria-controls');
        // ต้องลงท้ายด้วย -content-PORTRAIT เป็นต้น (ห้ามมีอะไรต่อ)
        return ariaVal.endsWith(suffix); 
    });

    if (exactMatches.length > 0) {
        console.log(`Found exact suffix match for ${suffix}:`, exactMatches[0].getAttribute('aria-controls'));
        return exactMatches[0];
    }

    // ถ้าไม่เจอแบบลงท้ายเป๊ะๆ ลองหาแบบที่มีคำนั้นอยู่ข้างใน 
    // และตรวจเช็คแบบละเอียด (เช่น ห้ามมี _3_4 ต่อท้ายสำหรับ PORTRAIT)
    let partialMatches = elements.filter(el => {
        const ariaVal = el.getAttribute('aria-controls');
        if (ariaVal.includes(suffix)) {
             // ถ้า suffix คือ -content-PORTRAIT ห้ามมี _ ต่อท้าย (กัน -content-PORTRAIT_3_4)
             // ถ้ามี _ ต่อท้ายแปลว่าไม่ใช่ตัวจริง
             const suffixIndex = ariaVal.indexOf(suffix);
             const afterSuffix = ariaVal.substring(suffixIndex + suffix.length);
             if (afterSuffix === '' || !afterSuffix.startsWith('_')) {
                 return true;
             }
        }
        return false;
    });

    if (partialMatches.length > 0) {
         console.log(`Found partial match for ${suffix}:`, partialMatches[0].getAttribute('aria-controls'));
         return partialMatches[0];
    }

    console.warn(`Could not find any element for suffix: ${suffix}`);
    return null;
}

async function simulateClick(element) {
    if (!element) return;
    console.log('Simulating click on:', element);
    element.focus();
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window }));
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, view: window }));
    element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    element.click();
    await delay(500);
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
    const imageTab = findElementByAriaControlsExactSuffix('-content-IMAGE');
    await simulateClick(imageTab);

    // เลือกสัดส่วน
    const portraitBtn = findElementByAriaControlsExactSuffix('-content-PORTRAIT');
    await simulateClick(portraitBtn);

    // เลือก x1 เสมอสำหรับรูป
    const clip1Btn = findElementByAriaControlsExactSuffix('-content-1');
    await simulateClick(clip1Btn);

    // ปิดเมนู
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await delay(600);

    // ใส่ Prompt รูปและกด Enter
    await pasteTextToSlate(editor, imagePrompt);
    console.log('กด Enter เพื่อสร้างรูป...');
    
    // นับจำนวน Tile (รูป/วิดีโอ) ที่มีอยู่ก่อนกดสร้าง
    const initialTileCount = document.querySelectorAll('div[data-tile-id]').length;
    console.log('จำนวน Tile ก่อนสร้าง:', initialTileCount);

    await pressEnter(editor);

    // ==== PHASE 2: WAIT & ANIMATE ====
    console.log('--- PHASE 2: รอรูปสร้างเสร็จแล้วทำให้เคลื่อนไหว ---');
    
    let generatedImageContainer = null;
    let attempts = 0;
    const MAX_ATTEMPTS = 60; // รอสูงสุด 60 * 3วิ = 3 นาที

    while (!generatedImageContainer && attempts < MAX_ATTEMPTS) {
        await delay(3000);
        console.log(`กำลังรอรูป... (${attempts + 1}/${MAX_ATTEMPTS})`);
        
        // หากล่องก้อนใหญ่ที่สุด (บรรจุรูปภาพ)
        const allGrids = document.querySelectorAll('div[data-testid="virtuoso-item-list"] > div[data-index]');
        
        // เช็คว่ามีก้อนใหม่เกิดขึ้นมาไหม
        if (allGrids.length > 0) {
             // เอาก้อนแรกสุดของอันล่าสุด (เพราะบางทีมีหลายก้อนในแชท)
             const latestGrid = allGrids[allGrids.length - 1];
             
             // จาก HTML ที่ส่งมา รูปภาพแต่ละรูปจะอยู่ใน div > div > div[data-tile-id]
             // เราจะเจาะเอารูปแรกสุดของก้อนนี้
             const firstTile = latestGrid.querySelector('div[data-tile-id]');
             
             if (firstTile) {
                 const tileText = firstTile.textContent || "";
                 
                 // 1. เช็คว่ามี % ไหม (ถ้ามีแปลว่ากำลังโหลด)
                 if (tileText.match(/\d+%/)) {
                      console.log('พบตัวเลข % แสดงว่ายังโหลดไม่เสร็จ...');
                      attempts++;
                      continue;
                 }
                 
                 // 2. เช็คว่าล้มเหลวไหม
                 if (tileText.includes('ล้มเหลว')) {
                      console.error('การสร้างภาพล้มเหลว');
                      alert('การสร้างภาพล้มเหลว กรุณาลองใหม่อีกครั้ง');
                      return false;
                 }

                 // 3. ตรวจสอบว่ามีเมนู 3 จุดโผล่มาหรือยัง (ตัวบ่งบอกว่าเสร็จจริง)
                 // จาก HTML คือ .sc-1046f06c-0 zTnBp และข้างในมี .sc-1046f06c-2 ddFjiJ
                 const menuWrapper = firstTile.querySelector('.sc-1046f06c-0');
                 const threeDotsBtn = menuWrapper ? (menuWrapper.querySelector('.sc-1046f06c-2') || menuWrapper.lastElementChild) : null;

                 if (!threeDotsBtn || !menuWrapper) {
                      console.log('รูปอาจจะขึ้นแล้ว แต่ปุ่มเมนู 3 จุดยังไม่มา กำลังรอต่อไป...');
                      attempts++;
                      continue;
                 }

                 // ถ้ารูปโหลดเสร็จแล้ว และมีปุ่ม 3 จุดแล้ว
                 console.log('รูปภาพแรกโหลดเสร็จสมบูรณ์! เตรียมกดปุ่ม 3 จุด');
                 
                 // จำลอง Hover เพื่อให้ปุ่มโผล่ (กันเหนียว)
                 firstTile.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, cancelable: true, view: window }));
                 firstTile.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window }));
                 await delay(800);

                 if (threeDotsBtn) {
                     generatedImageContainer = threeDotsBtn;
                     break;
                 }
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
    const videoTab = findElementByAriaControlsExactSuffix('-content-VIDEO');
    await simulateClick(videoTab);

    // เลือกสัดส่วนภาพ
    let targetRatioId = settings.aspectRatio === 'landscape' ? '-content-LANDSCAPE' : '-content-PORTRAIT';
    const ratioBtn = findElementByAriaControlsExactSuffix(targetRatioId);
    // หาแนวนอน/แนวตั้ง ไม่เจอ ให้ลองหาตัวที่คล้ายๆ กัน
    await simulateClick(ratioBtn);

    // เลือกจำนวนคลิป
    const targetClipId = `-content-${settings.numClips}`;
    const clipBtn = findElementByAriaControlsExactSuffix(targetClipId);
    await simulateClick(clipBtn);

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

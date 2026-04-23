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

    // ==== PHASE 2: MONITOR PROGRESS ====
    console.log('--- PHASE 2: รอ 3 วินาทีตามคำขอ ก่อนเริ่มติดตามสถานะ ---');
    await delay(3000); // รอ 3 วิหลังจากกดส่ง

    let isGenerationComplete = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 200; // รอสูงสุด (200 * 3วิ) = 10 นาที

    while (!isGenerationComplete && attempts < MAX_ATTEMPTS) {
        console.log(`[Fetch] รอบที่ ${attempts + 1}: กำลังตรวจสอบข้อมูลล่าสุด...`);
        
        const virtuosoList = document.querySelector('div[data-testid="virtuoso-item-list"]');
        let latestTile = null;

        if (virtuosoList) {
            // หาแถวทั้งหมด (rows) และเลือกแถวที่มี data-index สูงสุด
            const rows = Array.from(virtuosoList.querySelectorAll(':scope > div[data-index]'));
            if (rows.length > 0) {
                // เรียงลำดับตาม index เพื่อหาอันล่าสุดจริงๆ
                rows.sort((a, b) => parseInt(a.getAttribute('data-index')) - parseInt(b.getAttribute('data-index')));
                const latestRow = rows[rows.length - 1];
                const rowIndex = latestRow.getAttribute('data-index');
                
                // หา Tile ทั้งหมดในแถวล่าสุดนี้
                const tilesInRow = latestRow.querySelectorAll('div[data-tile-id]');
                if (tilesInRow.length > 0) {
                    // เลือก Tile ใบสุดท้ายของแถวล่าสุด (ล่าสุดของล่าสุด)
                    latestTile = tilesInRow[tilesInRow.length - 1];
                    console.log(`[Debug] ตรวจสอบแถวที่: ${rowIndex}, จำนวน Tile ในแถวนี้: ${tilesInRow.length}`);
                }
            }
        }
        
        if (latestTile) {
             const tileId = latestTile.getAttribute('data-tile-id');
             const tileText = latestTile.innerText || latestTile.textContent || "";
             
             console.log(`[Debug Fetch] กำลังติดตาม Tile ID: ${tileId}`);
             
             // ตรวจสอบเปอร์เซ็นต์
             const percentMatch = tileText.match(/(\d+)\s*%/);
             if (percentMatch) {
                  const progress = percentMatch[0];
                  console.log(`[Status] กำลังสร้าง: ${progress}`);
                  chrome.runtime.sendMessage({ action: 'updateStatus', message: `กำลังสร้างรูปภาพ: ${progress}` });
             } else {
                  // เช็คสถานะเสร็จสมบูรณ์
                  const hasImage = latestTile.querySelector('img');
                  const hasMenu = latestTile.querySelector('.sc-1046f06c-0');

                  console.log(`[Debug Check] hasImage: ${!!hasImage}, hasMenu: ${!!hasMenu}`);

                  if (hasImage && hasMenu) {
                       console.log('%c เสร็จ ', 'background: #222; color: #bada55; font-size: 20px;');
                       chrome.runtime.sendMessage({ action: 'updateStatus', message: `เสร็จสมบูรณ์!` });
                       isGenerationComplete = true;
                       break;
                  } else {
                       // ถ้าไม่มี % และยังไม่ครบเงื่อนไข อาจจะกำลังเริ่มเตรียมการ
                       console.log('[Status] กำลังรอการตอบสนองหรือรูปภาพกำลัง Render...');
                       chrome.runtime.sendMessage({ action: 'updateStatus', message: `กำลังเตรียมการ...` });
                  }
             }
        } else {
             console.log('[Status] ไม่พบรายการใหม่ใน virtuoso-item-list...');
        }

        attempts++;
        if (!isGenerationComplete) {
            await delay(3000); // รอ 3 วิก่อน fetch รอบถัดไป
        }
    }

    if (!isGenerationComplete) {
        console.log('[Timeout] การติดตามสถานะหมดเวลา');
        return false;
    }

    console.log('--- สิ้นสุดการทำงาน ---');
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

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
        console.log(`[Fetch] รอบที่ ${attempts + 1}: กำลังตรวจสอบข้อมูลล่าสุดที่ "บนสุด" (Index 0)...`);
        
        const virtuosoList = document.querySelector('div[data-testid="virtuoso-item-list"]');
        let latestTile = null;

        if (virtuosoList) {
            // ตามที่คุณแจ้ง: ตัวล่าสุดอยู่บนสุด ดังนั้นต้องดูที่ data-index="0"
            const topRow = virtuosoList.querySelector(':scope > div[data-index="0"]');
            if (topRow) {
                // หา Tile ทั้งหมดในแถวบนสุดนี้
                const tilesInRow = topRow.querySelectorAll('div[data-tile-id]');
                if (tilesInRow.length > 0) {
                    // เลือก Tile ใบแรกของแถวบนสุด (ตัวที่เพิ่งเจนใหม่ล่าสุด)
                    latestTile = tilesInRow[0];
                    console.log(`[Debug] ตรวจพบข้อมูลในแถว Index 0 (บนสุด) เรียบร้อย มีจำนวน Tile ในแถวนี้: ${tilesInRow.length}`);
                }
            } else {
                console.log('[Debug] ยังไม่พบแถว data-index="0" กำลังรอให้ระบบ Prepend ข้อมูลใหม่...');
            }
        }
        
        if (latestTile) {
             const tileId = latestTile.getAttribute('data-tile-id');
             const tileText = latestTile.innerText || latestTile.textContent || "";
             
             console.log(`[Debug Fetch] กำลังติดตาม Tile ID ล่าสุด (บนสุด): ${tileId}`);
             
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
             console.log('[Status] ยังไม่พบรายการใหม่ที่ Index 0...');
        }

        attempts++;
        if (!isGenerationComplete) {
            await delay(3000); // รอ 3 วิก่อน fetch รอบถัดไป
        }
    }

    // ==== PHASE 3: CREATE VIDEO FROM GENERATED IMAGE ====
    console.log('--- PHASE 3: กำลังนำรูปที่สร้างเสร็จมาทำวิดีโอ ---');
    
    // 1. กดปุ่ม "เริ่ม" (Start Frame) เพื่อเปิด Library
    // พยายามหาปุ่มที่มีคำว่า "เริ่ม" หรือมี aria-haspopup="dialog"
    let startFrameBtn = null;
    const allDialogTriggers = document.querySelectorAll('[aria-haspopup="dialog"]');
    
    console.log(`[Debug] พบปุ่ม aria-haspopup="dialog" ทั้งหมด ${allDialogTriggers.length} ปุ่ม`);
    
    for (let el of allDialogTriggers) {
        const text = (el.innerText || el.textContent || "").trim();
        console.log(`[Debug] ตรวจสอบปุ่ม Dialog: "${text}"`);
        if (text === 'เริ่ม' || text.includes('เริ่ม')) {
            startFrameBtn = el;
            break;
        }
    }

    // กรณีหาจากข้อความไม่เจอ (อาจจะมีไอคอนบัง) ลองหาจากตำแหน่ง (ปุ่มแรกในกลุ่ม)
    if (!startFrameBtn && allDialogTriggers.length >= 1) {
        console.log('[Debug] หาจากข้อความไม่เจอ ลองใช้ปุ่มแรกที่พบ...');
        startFrameBtn = allDialogTriggers[0];
    }

    if (startFrameBtn) {
        console.log('พบปุ่ม "เริ่ม" แล้ว! กำลังเปิด Library...', startFrameBtn);
        await simulateClick(startFrameBtn);
        console.log('รอ 3 วินาทีเพื่อให้ Library โหลดรูปภาพ...');
        await delay(3000); // เพิ่มเวลารอตามที่คุณขอ (3s)

        // 2. เลือกรูปแรกสุด (Index 0) ใน Library
        // เราจะค้นหา virtuoso-item-list ที่อยู่ใน Dialog/Popup
        const libraryList = document.querySelector('div[role="dialog"] div[data-testid="virtuoso-item-list"], div[data-testid="virtuoso-item-list"]');
        
        if (libraryList) {
            console.log('พบ Library List แล้ว กำลังหาใบแรก (Index 0)...');
            const firstLibraryItem = libraryList.querySelector('div[data-index="0"]');
            
            if (firstLibraryItem) {
                console.log('พบรูปภาพใบแรก (Index 0)! กำลังคลิกเลือก...');
                await simulateClick(firstLibraryItem);
                await delay(1500); // รอให้ระบบประมวลผลการเลือกรูป
            } else {
                console.error('ไม่พบรูปภาพ Index 0 ใน Library');
                alert('เปิดเมนูสำเร็จ แต่หารูปภาพ Index 0 ไม่เจอ กรุณาคลิกเลือกรูปที่ต้องการด้วยตัวเองครับ');
                return false;
            }
        } else {
            console.error('ไม่พบ virtuoso-item-list ใน Library');
            alert('ไม่พบรายการรูปภาพใน Library กรุณาเลือกด้วยตัวเองครับ');
            return false;
        }
    } else {
        console.error('ไม่พบปุ่ม "เริ่ม" (Start Frame)');
        alert('ไม่พบปุ่ม "เริ่ม" สำหรับใส่รูปภาพอ้างอิง');
        return false;
    }

    // 3. ตั้งค่าโหมดวิดีโอและสัดส่วน
    console.log('กำลังตั้งค่าวิดีโอ...');
    await openMenu();
    
    // เลือกแท็บวิดีโอ
    const videoTab = findElementByAriaControlsExactSuffix('-content-VIDEO');
    await simulateClick(videoTab);

    // เลือกสัดส่วนภาพ
    let targetRatioId = settings.aspectRatio === 'landscape' ? '-content-LANDSCAPE' : '-content-PORTRAIT';
    const ratioBtn = findElementByAriaControlsExactSuffix(targetRatioId);
    await simulateClick(ratioBtn);

    // เลือกจำนวนคลิป
    const targetClipId = `-content-${settings.numClips}`;
    const clipBtn = findElementByAriaControlsExactSuffix(targetClipId);
    await simulateClick(clipBtn);
    
    // เลือกโหมด VIDEO_REFERENCES (ตามที่คุณขอเพิ่มเติม)
    const refBtn = findElementByAriaControlsExactSuffix('-content-VIDEO_REFERENCES');
    if (refBtn) {
        console.log('เลือกโหมด Video References...');
        await simulateClick(refBtn);
    }

    // ปิดเมนู
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await delay(600);

    // 4. วาง Prompt วิดีโอ
    await pasteTextToSlate(editor, videoPrompt);
    console.log('วาง Prompt วิดีโอสำเร็จ! (พร้อมส่งคำสั่ง)');
    
    // (คอมเมนต์ Enter ไว้เหมือนเดิมเพื่อเซฟเครดิต)
    // await pressEnter(editor);

    console.log('🎉 Automation สำเร็จครบถ้วนทุกขั้นตอน!');
    chrome.runtime.sendMessage({ action: 'updateStatus', message: `เสร็จสมบูรณ์! พร้อมสร้างวิดีโอ` });
    return true;

  } catch (err) {
    console.error('Flow Ad Automator Error:', err);
    return false;
  }
}

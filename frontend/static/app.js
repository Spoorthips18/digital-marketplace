(() => {
  const $ = (s) => document.querySelector(s);
  const status = (el, text) => { if (el) el.textContent = text; };
  const speechAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
  const uiKannada = () => localStorage.getItem('coastal-language') === 'kn';
  const uiText = (en, kn) => uiKannada() ? ((typeof translations !== 'undefined' && translations[en]) || kn) : en;

  const toAsciiDigits = value => value.replace(/[\u0ce6-\u0cef]/g, d => String(d.charCodeAt(0) - 0x0ce6));
  const localDate = offset => { const d = new Date(); d.setDate(d.getDate()+offset); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  function fillCatchFields(spoken) {
    let normalized=toAsciiDigits(spoken).toLowerCase();
    const numberWords=[
      ['\u0c87\u0ca8\u0ccd\u0ca8\u0cc2\u0cb0\u0cc1','200'],['\u0c90\u0ca8\u0cc2\u0cb0\u0cc1','500'],['\u0ca8\u0cc2\u0cb0\u0cc1','100'],['\u0cb8\u0cbe\u0cbf\u0cb0','1000'],
      ['\u0c92\u0c82\u0cac\u0ca4\u0ccd\u0ca4\u0cc1','9'],['\u0c8e\u0c82\u0c9f\u0cc1','8'],['\u0c87\u0caa\u0ccd\u0caa\u0ca4\u0ccd\u0ca4\u0cc1','20'],['\u0cb9\u0ca8\u0ccd\u0ca8\u0cc6\u0cb0\u0ca1\u0cc1','12'],
      ['\u0cb9\u0ca4\u0ccd\u0ca4\u0cc1','10'],['\u0ca8\u0cbe\u0cb2\u0ccd\u0c95\u0cc1','4'],['\u0cae\u0cc2\u0cb0\u0cc1','3'],['\u0c8f\u0cb3\u0cc1','7'],['\u0c92\u0c82\u0ca6\u0cc1','1'],
      ['\u0c8e\u0cb0\u0ca1\u0cc1','2'],['\u0c90\u0ca6\u0cc1','5'],['\u0c86\u0cb0\u0cc1','6'],['\u0cae\u0cc2\u0cb5\u0ca4\u0ccd\u0ca4\u0cc1','30'],
      ['twenty','20'],['fifteen','15'],['fourteen','14'],['thirteen','13'],['twelve','12'],['eleven','11'],['ten','10'],['nine','9'],['eight','8'],['seven','7'],['six','6'],['five','5'],['four','4'],['three','3'],['two','2'],['one','1']
    ];
    for(const [word,value] of numberWords) normalized=/^[a-z]+$/.test(word)?normalized.replace(new RegExp('\\b'+word+'\\b','g'),value):normalized.split(word).join(value);
    const names=[
      ['mixed fish','Mixed Fish'],['\u0cae\u0cbf\u0cb6\u0ccd\u0cb0 \u0cae\u0cc0\u0ca8\u0cc1','Mixed Fish'],
      ['squid','Squid'],['calamari','Squid'],['sardines','Sardines'],['sardine','Sardines'],['bhootai','Sardines'],['\u0cac\u0cc2\u0ca4\u0cbe\u0caf\u0cbf','Sardines'],['\u0cae\u0ca4\u0ccd\u0ca4\u0cbf','Sardines'],
      ['mackerel','Mackerel'],['bangude','Mackerel'],['\u0cac\u0c82\u0c97\u0cc1\u0ca1\u0cc6','Mackerel'],['pomfret','Pomfret'],['paplet','Pomfret'],['manji','Pomfret'],['\u0cae\u0cbe\u0c82\u0c9c\u0cbf','Pomfret'],
      ['tuna','Tuna'],['anchovy','Anchovy'],['prawns','Prawns'],['prawn','Prawns'],['\u0cb8\u0cc0\u0c97\u0ca1\u0cbf','Prawns'],['kingfish','Kingfish'],['anjal','Kingfish'],['\u0c85\u0c82\u0c9c\u0cb2\u0ccd','Kingfish']
    ];
    const fish=names.find(([alias])=>normalized.includes(alias));
    if(fish) $('#fish-name').value=fish[1];
    const qty=normalized.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo(?:grams?)?|\u0c95\u0cc6\u0c9c\u0cbf|\u0c95\u0cbf\u0cb2\u0ccb(?:\u0c97\u0ccd\u0cb0\u0cbe\u0c82)?)/i);
    const price=normalized.match(/(?:\u20b9|rs\.?\s*|rupees?\s*|\u0cb0\u0cc2\u0caa\u0cbe\u0caf\u0cbf\s*)(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rupees?|rs\.?|\u0cb0\u0cc2\u0caa\u0cbe\u0caf\u0cbf)|(?:price|cost|\u0cac\u0cc6\u0cb2\u0cc6)[^\d]{0,20}(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rupees?\s*)?(?:per|\/)\s*(?:kg|kilo(?:gram)?s?)/i);
    if(qty) $('#fish-quantity').value=qty[1];
    if(price) $('#fish-price').value=price[1]||price[2]||price[3]||price[4];
    let period='';
    if(/morning|\u0cac\u0cc6\u0cb3\u0c97\u0ccd\u0c97\u0cc6|\u0cac\u0cc6\u0cb3\u0cbf\u0c97\u0ccd\u0c97\u0cc6/.test(normalized)) period='morning';
    else if(/afternoon|\u0cae\u0ca7\u0ccd\u0caf\u0cbe\u0cb9\u0ccd\u0ca8/.test(normalized)) period='afternoon';
    else if(/evening|\u0cb8\u0c82\u0c9c\u0cc6/.test(normalized)) period='evening';
    if(period) $('#catch-period').value=period;
    const clock=normalized.match(/(?:until|till|by|\u0cb5\u0cb0\u0cc6)[^\d]{0,16}(\d{1,2})(?::(\d{2}))?\s*(am|pm)?|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    if(clock){
      let hour=Number(clock[1]||clock[4]), minute=clock[2]||clock[5]||'00', ampm=(clock[3]||clock[6]||'').toLowerCase();
      if(ampm==='pm'&&hour<12) hour+=12; else if(ampm==='am'&&hour===12) hour=0;
      else if(!ampm&&period==='afternoon'&&hour<12) hour+=12; else if(!ampm&&period==='evening'&&hour<12) hour+=12;
      $('#availability-until').value=`${String(hour).padStart(2,'0')}:${minute}`;
    }
    return {fish:!!fish,quantity:!!qty,price:!!price,period:!!period,until:!!clock};
  }
  async function interpretCatchTranscript(spoken, selectedLanguage) {
    const out=$('#entry-status'), source=(selectedLanguage||$('#entry-language').value).startsWith('kn')?'kn':'en';
    const translationWrap=$('#entry-translation-wrap'), translation=$('#entry-translation');
    const direct=fillCatchFields(spoken);
    if(source==='en') {
      translationWrap.hidden=true;
      const count=Object.values(direct).filter(Boolean).length;
      status(out,count?'English voice matched the available listing fields. Review and correct them before publishing.':'I heard the speech, but could not identify the listing details. Enter or correct them manually.');
      return;
    }
    // Kannada vocabulary matching runs locally first and never depends on a translator key.
    translationWrap.hidden=true;
    try {
      const response=await fetch('/api/voice/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:spoken,source_language:'kn'})});
      if(!response.ok) throw new Error('optional translation unavailable');
      const data=await response.json();
      translation.textContent=data.translated_text; translationWrap.hidden=false;
      const translated=fillCatchFields(data.translated_text);
      const count=Object.values(direct).filter(Boolean).length+Object.values(translated).filter(Boolean).length;
      status(out,count?'Kannada voice was processed. An English translation is shown when available. Review all fields before publishing.':'Speech was recognized, but listing details were not identified. Enter or correct them manually.');
    } catch(_error) {
      const count=Object.values(direct).filter(Boolean).length;
      status(out,count?'Kannada words matched the built-in fish and number vocabulary. Check the fields; fill any missing details manually.':'Transcript kept above. This Kannada wording is not in the built-in vocabulary yet; fill or correct the fields manually.');
    }
  }
  $('#speak-entry-translation')?.addEventListener('click',()=>{
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance) return;
    const utterance=new SpeechSynthesisUtterance($('#entry-translation').textContent); utterance.lang='en-US';
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
  });

  let pendingCatchTranscript='', pendingCatchLanguage='en-IN';
  const dictate = $('#dictate');
  if (dictate) {
    if (!speechAPI) dictate.title = 'Speech recognition is not available here. Try Chrome or Edge and fill the fields manually.';
    dictate.addEventListener('click', () => {
      const out=$('#entry-status'), transcript=$('#entry-transcript');
      if (!speechAPI) { status(out,uiText('Speech recognition is unavailable here. Try Chrome or Edge, allow microphone access, and retry.','? ????????????? ????? ???????????? ?????????. Chrome ???? Edge ????, ?????????? ?????? ???? ????? ??????????.'));  return; }
      const rec=new speechAPI(); rec.lang=$('#entry-language').value; rec.interimResults=true; rec.continuous=false;
      status(out,'Listening. Keep this page open while you speak.'); pendingCatchTranscript=''; $('#process-entry').disabled=true; if(transcript) transcript.textContent=''; dictate.disabled=true;
      rec.onresult=e=>{ let finalText='', interim=''; for(let i=0;i<e.results.length;i++){ if(e.results[i].isFinal) finalText+=e.results[i][0].transcript+' '; else interim+=e.results[i][0].transcript; }
        const heard=(finalText+interim).trim(); if(transcript) transcript.textContent=heard;
        if(finalText.trim()){ pendingCatchTranscript=finalText.trim(); pendingCatchLanguage=rec.lang; $('#process-entry').disabled=false; status(out,'Transcript ready. Press Submit voice & fill fields to translate and fill the form.'); }
      };
      rec.onerror=e=>{ const msg=e.error==='not-allowed'||e.error==='service-not-allowed'?uiText('Microphone access is blocked. Allow it in the browser address bar and retry.','?????????? ?????? ??????????????. ????????????? ?????? ???? ????? ??????????.'):e.error==='no-speech'?uiText('No speech detected. Try again and speak after the listening message.','????? ??????????. ????? ??????????; ????????????? ??? ?????? ???? ???????.'):`Speech recognition failed (${e.error}). Check browser support and your internet connection.`; status(out,msg); };
      rec.onend=()=>{dictate.disabled=false;};
      try{rec.start();}catch(e){dictate.disabled=false;status(out,`Could not start speech recognition (${e.message}). Reload and try again.`);}
    });
  }

  $('#process-entry')?.addEventListener('click',async()=>{
    if(!pendingCatchTranscript) return;
    $('#process-entry').disabled=true;
    try { await interpretCatchTranscript(pendingCatchTranscript,pendingCatchLanguage); }
    finally { $('#process-entry').disabled=false; }
  });
  document.querySelectorAll('.entry-mode').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('.entry-mode').forEach(item=>item.classList.toggle('active',item===button));
    const voiceOnly=button.dataset.entryMode==='voice-only';
    $('#speech-entry-panel').hidden=voiceOnly; $('#voice-only-panel').hidden=!voiceOnly;
    $('#voice-only-flag').value=voiceOnly?'1':'0'; $('#listing-details').disabled=voiceOnly; $('#listing-image').required=voiceOnly;
  }));

  let listingVoiceRecorder=null, listingVoiceStream=null, listingVoiceChunks=[];
  $('#record-listing-voice')?.addEventListener('click',async()=>{
    const out=$('#listing-voice-status');
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status(out,'Audio recording is not supported in this browser.');return;}
    try {
      listingVoiceStream=await navigator.mediaDevices.getUserMedia({audio:true});
      listingVoiceRecorder=new MediaRecorder(listingVoiceStream); listingVoiceChunks=[];
      listingVoiceRecorder.ondataavailable=e=>{if(e.data.size)listingVoiceChunks.push(e.data);};
      listingVoiceRecorder.onstop=()=>{
        const blob=new Blob(listingVoiceChunks,{type:listingVoiceRecorder.mimeType||'audio/webm'});
        const ext=blob.type.includes('ogg')?'ogg':blob.type.includes('mp4')?'mp4':'webm';
        const file=new File([blob],`catch-voice.${ext}`,{type:blob.type});
        const transfer=new DataTransfer(); transfer.items.add(file); $('#listing-voice-audio').files=transfer.files;
        const player=$('#listing-voice-preview'); player.src=URL.createObjectURL(blob); player.hidden=false;
        listingVoiceStream.getTracks().forEach(track=>track.stop());
        $('#record-listing-voice').disabled=false; $('#stop-listing-voice').disabled=true;
        status(out,$('#listing-audio-language').value==='tcy'?'Tulu recording is ready. It will stay audio-only.':'Voice recording is ready. If fields remain empty, publishing will create a voice-only listing.');
      };
      listingVoiceRecorder.start(); $('#record-listing-voice').disabled=true; $('#stop-listing-voice').disabled=false; status(out,'Recording voice?');
    } catch(error) { status(out,error.name==='NotAllowedError'?'Microphone permission denied. Allow access and retry.':`Could not start recording: ${error.message}`); }
  });
  $('#stop-listing-voice')?.addEventListener('click',()=>{if(listingVoiceRecorder?.state==='recording') listingVoiceRecorder.stop();});
  $('#listing-audio-language')?.addEventListener('change',()=>{
    if($('#listing-audio-language').value==='tcy') status($('#listing-voice-status'),'Tulu audio is never transcribed or translated.');
  });
  $('#listing-form')?.addEventListener('submit',event=>{
    const details=$('#listing-details'), audio=$('#listing-voice-audio').files?.[0], image=$('#listing-image').files?.[0], fish=$('#fish-name').value.trim();
    const qty=Number($('#fish-quantity').value), price=Number($('#fish-price').value);
    const complete=!!fish&&qty>0&&$('#fish-quantity').value!==''&&$('#fish-price').value!==''&&price>=0;
    const explicitVoiceOnly=$('#voice-only-flag').value==='1';
    if(explicitVoiceOnly||(!complete&&audio)) {
      if(!audio){event.preventDefault();status($('#listing-voice-status'),'Record a voice message before publishing a voice-only listing.');return;}
      if(!image){event.preventDefault();$('#voice-only-flag').value='1';$('#listing-image').required=true;status($('#listing-voice-status'),'Add a catch photo. A photo is required for voice-only listings.');return;}
      $('#voice-only-flag').value='1'; $('#listing-image').required=true; details.disabled=true; return;
    }
    if(!complete){event.preventDefault();details.disabled=false;$('#fish-name').required=true;$('#fish-quantity').required=true;$('#fish-price').required=true;$('#listing-form').reportValidity();return;}
    details.disabled=false;
  });

  const modeButtons = document.querySelectorAll('.mode');
  modeButtons.forEach(btn => btn.addEventListener('click', () => {
    modeButtons.forEach(x => x.classList.toggle('active', x === btn));
    const tulu = btn.dataset.mode === 'tulu'; $('#text-form').hidden = tulu; $('#tulu-composer').hidden = !tulu;
  }));
  document.querySelectorAll('.speak-translation').forEach(button => button.addEventListener('click', () => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const utterance = new SpeechSynthesisUtterance(button.parentElement.querySelector('p').textContent);
    utterance.lang = button.dataset.language; window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
  }));

  let recorder, chunks = [], recordedBlob = null, activeKind = '';
  async function startRecording(kind, statusEl) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { status(statusEl, 'Audio recording is not supported by this browser.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = new MediaRecorder(stream); chunks = []; activeKind = kind;
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => { recordedBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }); stream.getTracks().forEach(t => t.stop());
        const player = kind === 'tulu' ? $('#tulu-preview') : $('#ke-preview'); player.src = URL.createObjectURL(recordedBlob); player.hidden = false;
        if (kind === 'tulu') $('#send-tulu').disabled = false;
        status(statusEl, 'Recording ready. Preview it before sending.'); };
      recorder.start();
      if (kind === 'tulu') { $('#record-tulu').disabled = true; $('#stop-tulu').disabled = false; }
      else { $('#record-ke').disabled = true; $('#stop-ke').disabled = false; }
      status(statusEl, 'Recording…');
    } catch (err) { status(statusEl, err.name === 'NotAllowedError' ? 'Microphone permission denied. Allow access and retry.' : `Could not access microphone: ${err.message}`); }
  }
  function stopRecording(kind) {
    if (recorder?.state === 'recording' && activeKind === kind) recorder.stop();
    if (kind === 'tulu') { $('#record-tulu').disabled = false; $('#stop-tulu').disabled = true; }
    else { $('#record-ke').disabled = false; $('#stop-ke').disabled = true; }
  }
  $('#record-tulu')?.addEventListener('click', () => startRecording('tulu', $('#tulu-status')));
  $('#stop-tulu')?.addEventListener('click', () => stopRecording('tulu'));
  $('#record-ke')?.addEventListener('click', () => startRecording('ke', $('#message-status')));
  $('#stop-ke')?.addEventListener('click', () => stopRecording('ke'));

  const textForm = $('#text-form');
  textForm?.addEventListener('submit', async e => {
    e.preventDefault(); const text = $('#message-text').value.trim(); if (!text) return;
    const out = $('#message-status'); status(out, 'Sending…');
    try { const res = await fetch('/api/messages/text', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({receiver_id:window.CHAT_PEER,text,language:$('#message-language').value}) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Message could not be sent.');
      if (data.translation_error) { status(out, data.translation_error); } else { status(out, 'Message sent with translation.'); }
      $('#message-text').value = '';
      if (recordedBlob && activeKind === 'ke') await uploadAudio('/api/messages/audio', 'ke');
      else setTimeout(() => location.reload(), 900);
    } catch(err) { status(out, err.message); }
  });

  async function uploadAudio(endpoint, kind) {
    const out = $(kind === 'tulu' ? '#tulu-status' : '#message-status');
    if (!recordedBlob) { status(out, 'Record and preview audio before sending.'); return; }
    status(out, 'Uploading original audio…');
    const data = new FormData(); data.append('receiver_id', window.CHAT_PEER); data.append('audio', recordedBlob, 'voice-message.webm');
    data.append('duration', ''); data.append('language', $('#message-language')?.value || 'en');
    try { const res = await fetch(endpoint, {method:'POST',body:data}); const json = await res.json(); if (!res.ok) throw new Error(json.error || 'Upload failed.');
      recordedBlob = null; status(out, 'Audio delivered.'); setTimeout(() => location.reload(), 700);
    } catch(err) { status(out, `${err.message} Your preview is still available; retry sending.`); }
  }
  $('#send-tulu')?.addEventListener('click', () => uploadAudio('/api/messages/tulu','tulu'));
  $('#message-text')?.closest('form')?.querySelector('.composer-bottom .button')?.addEventListener('click', e => {
    if (recordedBlob && activeKind === 'ke' && !$('#message-text').value.trim()) { e.preventDefault(); uploadAudio('/api/messages/audio','ke'); }
  });

  $('#voice-message')?.addEventListener('click', () => {
    const out = $('#message-status'); if (!speechAPI) { status(out, 'Speech recognition is not supported. You can type a message or send an audio recording.'); return; }
    const rec = new speechAPI(); rec.lang = $('#message-language').value === 'kn' ? 'kn-IN' : 'en-IN'; rec.interimResults = false;
    status(out, 'Listening…'); rec.onresult = e => { $('#message-text').value = e.results[0][0].transcript; status(out, 'Transcript ready. Review it and press Send.'); };
    rec.onerror = e => status(out, `Speech recognition failed (${e.error}). Please type or record the message.`); rec.start();
  });

  const translations = {
    'Home':'\u0cae\u0ca8\u0cc6','Marketplace':'\u0cae\u0cbe\u0cb0\u0cc1\u0c95\u0c9f\u0ccd\u0c9f\u0cc6','Dashboard':'\u0ca1\u0ccd\u0caf\u0cbe\u0cb7\u0ccd\u0cac\u0ccb\u0cb0\u0ccd\u0ca1\u0ccd','Messages':'\u0cb8\u0c82\u0ca6\u0cc7\u0cb6\u0c97\u0cb3\u0cc1','Sign out':'\u0cb2\u0cbe\u0c97\u0ccd\u0c94\u0c9f\u0ccd','Log in':'\u0cb2\u0cbe\u0c97\u0cbf\u0ca8\u0ccd','Join the market':'\u0cae\u0cbe\u0cb0\u0cc1\u0c95\u0c9f\u0ccd\u0c9f\u0cc6\u0c97\u0cc6 \u0cb8\u0cc7\u0cb0\u0cbf',
    'A fairer way to buy local':'\u0cb8\u0ccd\u0ca5\u0cb3\u0cc0\u0caf\u0cb5\u0cbe\u0c97\u0cbf \u0cae\u0cbe\u0cb0\u0cc1\u0cb5 \u0ca8\u0ccd\u0caf\u0cbe\u0caf\u0caf\u0cc1\u0ca4 \u0cae\u0cbe\u0cb0\u0ccd\u0c97','Fresh catch.':'\u0ca4\u0cbe\u0c9c\u0cbe \u0cae\u0cc0\u0ca8\u0cc1.','Closer connections.':'\u0c87\u0ca8\u0ccd\u0ca8\u0cb7\u0ccd\u0c9f\u0cc1 \u0cb9\u0ca4\u0ccd\u0ca4\u0cbf\u0cb0\u0cb5\u0cbe\u0ca6 \u0cb8\u0c82\u0cac\u0c82\u0ca7\u0c97\u0cb3\u0cc1.','Explore today\'s catch':'\u0c87\u0c82\u0ca6\u0cbf\u0ca8 \u0ca4\u0cbe\u0c9c\u0cbe \u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cb9\u0cbf\u0ca1\u0cbf\u0ca4 \u0ca8\u0ccb\u0ca1\u0cbf','Today\'s catch':'\u0c87\u0c82\u0ca6\u0cbf\u0ca8 \u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cb9\u0cbf\u0ca1\u0cbf\u0ca4','See all fish':'\u0c8e\u0cb2\u0ccd\u0cb2\u0cbe \u0cae\u0cc0\u0ca8\u0cc1\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0ca8\u0ccb\u0ca1\u0cbf',
    'Find your fresh catch.':'\u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0ca4\u0cbe\u0c9c\u0cbe \u0cae\u0cc0\u0ca8\u0cc1\u0ca8\u0ccd\u0ca8\u0cc1 \u0c95\u0c82\u0ca1\u0cc1\u0c95\u0cca\u0cb3\u0ccd\u0cb3\u0cbf.','Search fish, e.g. sardines':'\u0cae\u0cc0\u0ca8\u0cc1 \u0cb9\u0cc1\u0ca1\u0cc1\u0c95\u0cbf, \u0c89\u0ca6\u0cbe: \u0cac\u0cc2\u0ca4\u0cbe\u0caf\u0cbf','Max price':'\u0c97\u0cb0\u0cbf\u0cb7\u0ccd\u0ca0 \u0cac\u0cc6\u0cb2\u0cc6','Search':'\u0cb9\u0cc1\u0ca1\u0cc1\u0c95\u0cbf',
    'Fisher\'s corner':'\u0cae\u0cc0\u0ca8\u0cc1\u0c97\u0cbe\u0cb0\u0cb0 \u0cb5\u0cbf\u0cad\u0cbe\u0c97','Share today\'s catch.':'\u0c87\u0c82\u0ca6\u0cbf\u0ca8 \u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cb9\u0cbf\u0ca1\u0cbf\u0ca4\u0cb5\u0ca8\u0ccd\u0ca8\u0cc1 \u0cb9\u0c82\u0c9a\u0cbf\u0c95\u0cca\u0cb3\u0ccd\u0cb3\u0cbf.','Update your listing.':'\u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd \u0ca8\u0cb5\u0cc0\u0c95\u0cb0\u0cbf\u0cb8\u0cbf.','Fish type':'\u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0caa\u0ccd\u0cb0\u0c95\u0cbe\u0cb0','Quantity':'\u0caa\u0ccd\u0cb0\u0cae\u0cbe\u0ca3','Price per kg':'\u0caa\u0ccd\u0cb0\u0ca4\u0cbf \u0c95\u0cc6.\u0c9c\u0cbf. \u0cac\u0cc6\u0cb2\u0cc6','Catch date':'\u0cb9\u0cbf\u0ca1\u0cbf\u0ca6 \u0ca6\u0cbf\u0ca8\u0cbe\u0c82\u0c95','Available date':'\u0cb2\u0cad\u0ccd\u0caf\u0cb5\u0cbf\u0cb0\u0cc1\u0cb5 \u0ca6\u0cbf\u0ca8\u0cbe\u0c82\u0c95','Available time':'\u0cb2\u0cad\u0ccd\u0caf\u0cb5\u0cbf\u0cb0\u0cc1\u0cb5 \u0cb8\u0cae\u0caf','Fish photo':'\u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cab\u0ccb\u0c9f\u0ccb','Prefer to speak?':'\u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cbe\u0ca1\u0cbf \u0cb9\u0cc7\u0cb3\u0cb2\u0cc1 \u0cac\u0caf\u0cb8\u0cc1\u0cb5\u0cbf\u0cb0\u0cbe?','Start voice entry':'\u0ca7\u0ccd\u0cb5\u0ca8\u0cbf\u0caf\u0cb2\u0ccd\u0cb2\u0cbf \u0cb5\u0cbf\u0cb5\u0cb0 \u0cb8\u0cc7\u0cb0\u0cbf\u0cb8\u0cbf','Publish listing':'\u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd \u0caa\u0ccd\u0cb0\u0c95\u0c9f\u0cbf\u0cb8\u0cbf','Save changes':'\u0cac\u0ca6\u0cb2\u0cbe\u0cb5\u0ca3\u0cc6\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0c89\u0cb3\u0cbf\u0cb8\u0cbf','Recognized speech':'\u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cbf\u0ca6 \u0cae\u0cbe\u0ca4\u0cc1','Clear details build trust.':'\u0cb8\u0ccd\u0caa\u0cb7\u0ccd\u0c9f \u0cb5\u0cbf\u0cb5\u0cb0\u0c97\u0cb3\u0cc1 \u0ca8\u0c82\u0cac\u0cbf\u0c95\u0cc6 \u0cae\u0cc2\u0ca1\u0cbf\u0cb8\u0cc1\u0ca4\u0ccd\u0ca4\u0cb5\u0cc6.','Good catch. Fair price. A stronger coast.':'\u0ca4\u0cbe\u0c9c\u0cbe \u0cae\u0cc0\u0ca8\u0cc1. \u0ca8\u0ccd\u0caf\u0cbe\u0caf\u0caf\u0cc1\u0ca4 \u0cac\u0cc6\u0cb2\u0cc6. \u0cac\u0cb2\u0cb5\u0cbe\u0ca6 \u0c95\u0ccb\u0cb8\u0ccd\u0c9f\u0ccd.'
  };
  Object.assign(translations, {
    'Speech recognition is unavailable here. Try Chrome or Edge, allow microphone access, and retry.':'\u0c88 \u0cac\u0ccd\u0cb0\u0ccc\u0cb8\u0cb0\u0ccd\u0ca8\u0cb2\u0ccd\u0cb2\u0cbf \u0cae\u0cbe\u0ca4\u0cbf\u0ca8 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cc1\u0cb5\u0cbf\u0c95\u0cc6 \u0c87\u0cb2\u0ccd\u0cb2. Chrome \u0c85\u0ca5\u0cb5\u0cbe Edge \u0cac\u0cb3\u0cb8\u0cbf, \u0cae\u0cbe\u0caf\u0cbf\u0c95\u0ccd\u0cb0\u0ccb\u0cab\u0ccb\u0ca8\u0ccd \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0ca8\u0cc0\u0ca1\u0cbf \u0cae\u0ca4\u0ccd\u0ca4\u0cc6 \u0caa\u0ccd\u0cb0\u0caf\u0ca4\u0ccd\u0ca8\u0cbf\u0cb8\u0cbf.',
    'Listening? Keep this page open while you speak.':'\u0c95\u0cc7\u0cb3\u0cbf\u0cb8\u0cbf\u0c95\u0cca\u0cb3\u0ccd\u0cb3\u0cb2\u0cbe\u0c97\u0cbf\u0ca6\u0cc6? \u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cbe\u0ca1\u0cc1\u0cb5\u0cbe\u0c97 \u0c88 \u0caa\u0cc1\u0c9f\u0cb5\u0ca8\u0ccd\u0ca8\u0cc1 \u0ca4\u0cc6\u0cb0\u0cc6\u0ca6\u0cbf\u0cb0\u0cbf.',
    'Recognized speech and filled matching fields. Check them and complete anything missing.':'\u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cc1 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cbf \u0cb9\u0cca\u0c82\u0ca6\u0cbf\u0c95\u0cc6\u0caf\u0cbe\u0c97\u0cc1\u0cb5 \u0cb5\u0cbf\u0cb5\u0cb0\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0ca4\u0cc1\u0c82\u0cac\u0cbf\u0ca6\u0cc6. \u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0cbf\u0cb8\u0cbf, \u0cac\u0cbe\u0c95\u0cbf \u0cb5\u0cbf\u0cb5\u0cb0\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0ca4\u0cc1\u0c82\u0cac\u0cbf.',
    'Speech recognized, but fish, quantity, or price were not identified. Fill those fields manually.':'\u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cc1 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cbf\u0ca6\u0cc6; \u0c86\u0ca6\u0cb0\u0cc6 \u0cae\u0cc0\u0ca8\u0cc1, \u0caa\u0ccd\u0cb0\u0cae\u0cbe\u0ca3 \u0c85\u0ca5\u0cb5\u0cbe \u0cac\u0cc6\u0cb2\u0cc6 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cb2\u0cbe\u0c97\u0cbf\u0cb2\u0ccd\u0cb2. \u0c85\u0cb5\u0cc1\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0c95\u0cc8\u0caf\u0cbe\u0cb0\u0cc6 \u0ca4\u0cc1\u0c82\u0cac\u0cbf.',
    'Microphone access is blocked. Allow it in the browser address bar and retry.':'\u0cae\u0cbe\u0caf\u0cbf\u0c95\u0ccd\u0cb0\u0ccb\u0cab\u0ccb\u0ca8\u0ccd \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0ca8\u0cbf\u0cb0\u0cbe\u0c95\u0cb0\u0cbf\u0cb8\u0cb2\u0cbe\u0c97\u0cbf\u0ca6\u0cc6. \u0cac\u0ccd\u0cb0\u0ccc\u0cb8\u0cb0\u0ccd\u0ca8\u0cb2\u0ccd\u0cb2\u0cbf \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0ca8\u0cc0\u0ca1\u0cbf \u0cae\u0ca4\u0ccd\u0ca4\u0cc6 \u0caa\u0ccd\u0cb0\u0caf\u0ca4\u0ccd\u0ca8\u0cbf\u0cb8\u0cbf.',
    'No speech detected. Try again and speak after the listening message.':'\u0ca7\u0ccd\u0cb5\u0ca8\u0cbf \u0c95\u0cc7\u0cb3\u0cbf\u0cb8\u0cb2\u0cbf\u0cb2\u0ccd\u0cb2. \u0cae\u0ca4\u0ccd\u0ca4\u0cc6 \u0caa\u0ccd\u0cb0\u0caf\u0ca4\u0ccd\u0ca8\u0cbf\u0cb8\u0cbf; \u0c95\u0cc7\u0cb3\u0cbf\u0cb8\u0cbf\u0c95\u0cca\u0cb3\u0ccd\u0cb3\u0cc1\u0ca4\u0ccd\u0ca4\u0cbf\u0ca6\u0cc6 \u0c8e\u0c82\u0ca6\u0cbe\u0c97 \u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cbe\u0ca1\u0cbf.'
  });
  Object.assign(translations, {
    'Get started':'\u0caa\u0ccd\u0cb0\u0cbe\u0cb0\u0c82\u0cad\u0cbf\u0cb8\u0cbf','Create your account':'\u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0c96\u0cbe\u0ca4\u0cc6\u0caf\u0ca8\u0ccd\u0ca8\u0cc1 \u0cb0\u0c9a\u0cbf\u0cb8\u0cbf','Welcome back':'\u0cae\u0ca4\u0ccd\u0ca4\u0cc6 \u0cb8\u0ccd\u0cb5\u0cbe\u0c97\u0ca4.','Full name':'\u0caa\u0cc2\u0cb0\u0ccd\u0ca3 \u0cb9\u0cc6\u0cb8\u0cb0\u0cc1','Email address':'\u0c88\u0cae\u0cc6\u0caf\u0cbf\u0cb2\u0ccd \u0cb5\u0cbf\u0cb3\u0cbe\u0cb8','Phone':'\u0cb8\u0c82\u0caa\u0cb0\u0ccd\u0c95 \u0cb8\u0c82\u0c96\u0ccd\u0caf\u0cc6','I am a':'\u0ca8\u0cbe\u0ca8\u0cc1','Choose your role':'\u0caa\u0cbe\u0ca4\u0ccd\u0cb0\u0cb5\u0ca8\u0ccd\u0ca8\u0cc1 \u0c86\u0caf\u0ccd\u0c95\u0cc6 \u0cae\u0cbe\u0ca1\u0cbf','Fisher':'\u0cae\u0cc0\u0ca8\u0cc1\u0c97\u0cbe\u0cb0','Customer':'\u0c97\u0cbe\u0cb9\u0c95','Preferred language':'\u0c86\u0ca6\u0ccd\u0caf\u0ca4\u0cc6\u0caf \u0cad\u0cbe\u0cb7\u0cc6','English':'\u0c87\u0c82\u0c97\u0ccd\u0cb2\u0cbf\u0cb7\u0ccd','Kannada':'\u0c95\u0ca8\u0ccd\u0ca8\u0ca1','Password':'\u0caa\u0cbe\u0cb8\u0ccd\u0cb5\u0cb0\u0ccd\u0ca1\u0ccd','At least 8 characters':'\u0c95\u0ca8\u0cbf\u0cb7\u0ccd\u0ca0 8 \u0c85\u0c95\u0ccd\u0cb7\u0cb0\u0c97\u0cb3\u0cc1','Already have an account?':'\u0c88\u0c97\u0cbe\u0c97\u0cb2\u0cc7 \u0c96\u0cbe\u0ca4\u0cc6 \u0c87\u0ca6\u0cc6\u0caf\u0cc7?','New to the coast?':'\u0c95\u0ccb\u0cb8\u0ccd\u0c9f\u0ccd\u0ca8\u0cb2\u0ccd\u0cb2\u0cbf \u0cb9\u0cca\u0cb8\u0cb0\u0cbe?','Add a catch':'\u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cb9\u0cbf\u0ca1\u0cbf\u0ca4 \u0cb8\u0cc7\u0cb0\u0cbf\u0cb8\u0cbf','Browse marketplace':'\u0cae\u0cbe\u0cb0\u0cc1\u0c95\u0c9f\u0ccd\u0c9f\u0cc6 \u0ca8\u0ccb\u0ca1\u0cbf','My listings':'\u0ca8\u0ca8\u0ccd\u0ca8 \u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd\u0c97\u0cb3\u0cc1','Customer orders':'\u0c97\u0cbe\u0cb9\u0c95\u0cb0 \u0c86\u0ca1\u0cb0\u0ccd\u0c97\u0cb3\u0cc1','My orders':'\u0ca8\u0ca8\u0ccd\u0ca8 \u0c86\u0ca1\u0cb0\u0ccd\u0c97\u0cb3\u0cc1','No orders yet.':'\u0c87\u0ca8\u0ccd\u0ca8\u0cc2 \u0c86\u0ca1\u0cb0\u0ccd\u0c97\u0cb3\u0cbf\u0cb2\u0ccd\u0cb2.','Edit listing':'\u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd \u0ca4\u0cbf\u0ca6\u0ccd\u0ca6\u0cbf','Remove listing':'\u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd \u0ca4\u0c97\u0cc6\u0caf\u0cbf','Confirm':'\u0ca6\u0cc3\u0ca2\u0cbf\u0c95\u0cb0\u0cbf\u0cb8\u0cbf','Order':'\u0c86\u0ca1\u0cb0\u0ccd \u0cae\u0cbe\u0ca1\u0cbf','Conversations':'\u0cb8\u0c82\u0cad\u0cbe\u0cb7\u0ca3\u0cc6\u0c97\u0cb3\u0cc1','Tulu audio-only':'\u0ca4\u0cc1\u0cb3\u0cc1 \u0ca7\u0ccd\u0cb5\u0ca8\u0cbf \u0cae\u0cbe\u0ca4\u0ccd\u0cb0','Start recording':'\u0cb0\u0cc6\u0c95\u0cbe\u0cb0\u0ccd\u0ca1\u0cbf\u0c82\u0c97\u0ccd \u0caa\u0ccd\u0cbe\u0cb0\u0c82\u0cad\u0cbf\u0cb8\u0cbf','Stop':'\u0ca8\u0cbf\u0cb2\u0ccd\u0cb2\u0cbf\u0cb8\u0cbf','Send':'\u0c95\u0cb3\u0cbf\u0cb8\u0cbf','Record audio':'\u0ca7\u0ccd\u0cb5\u0ca8\u0cbf \u0cb0\u0cc6\u0c95\u0cbe\u0cb0\u0ccd\u0ca1\u0ccd \u0cae\u0cbe\u0ca1\u0cbf','No listings match those filters yet. Try another search.':'\u0c88 \u0cb9\u0cc1\u0ca1\u0cc1\u0c95\u0cbe\u0c9f\u0c95\u0ccd\u0c95\u0cc6 \u0cb9\u0cca\u0c82\u0ca6\u0cbf\u0c95\u0cc6\u0caf\u0cbe\u0c97\u0cc1\u0cb5 \u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0cbf\u0c82\u0c97\u0ccd \u0c87\u0cb2\u0ccd\u0cb2. \u0cac\u0cc7\u0cb0\u0cc6 \u0cb9\u0cc1\u0ca1\u0cc1\u0c95\u0cbf.'
  });
  Object.assign(translations, {
    'Dictate in Kannada or English. Check and correct the fields before publishing.':'\u0c95\u0ca8\u0ccd\u0ca8\u0ca1 \u0c85\u0ca5\u0cb5\u0cbe \u0c87\u0c82\u0c97\u0ccd\u0cb2\u0cbf\u0cb7\u0ccd\u0ca8\u0cb2\u0ccd\u0cb2\u0cbf \u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cbe\u0ca1\u0cbf. \u0cb2\u0cbf\u0cb8\u0ccd\u0c9f\u0ccd \u0cae\u0cbe\u0ca1\u0cc1\u0cb5 \u0cae\u0cc1\u0ca8\u0ccd\u0ca8 \u0cb5\u0cbf\u0cb5\u0cb0\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0cbf\u0cb8\u0cbf \u0ca4\u0cbf\u0ca6\u0ccd\u0ca6\u0cbf.',
    'Use Chrome or Edge on localhost/HTTPS, allow microphone access, and keep an internet connection for browser speech recognition.':'\u0cae\u0cbe\u0ca4\u0cbf\u0ca8 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cb2\u0cc1 Chrome \u0c85\u0ca5\u0cb5\u0cbe Edge \u0cac\u0cb3\u0cb8\u0cbf. \u0cae\u0cbe\u0caf\u0cbf\u0c95\u0ccd\u0cb0\u0ccb\u0cab\u0ccb\u0ca8\u0ccd \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0ca8\u0cc0\u0ca1\u0cbf, \u0c87\u0c82\u0c9f\u0cb0\u0ccd\u0ca8\u0cc6\u0c9f\u0ccd \u0cb8\u0c82\u0caa\u0cb0\u0ccd\u0c95 \u0c87\u0cb0\u0cb2\u0cbf.',
    'Your words will appear here while speaking.':'\u0cae\u0cbe\u0ca4\u0ca8\u0ccd\u0ca8\u0cbe\u0ca1\u0cc1\u0cb5\u0cbe\u0c97 \u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0cae\u0cbe\u0ca4\u0cc1\u0c97\u0cb3\u0cc1 \u0c87\u0cb2\u0ccd\u0cb2\u0cbf \u0c95\u0cbe\u0ca3\u0cbf\u0cb8\u0cbf\u0c95\u0cca\u0cb3\u0ccd\u0cb3\u0cc1\u0ca4\u0ccd\u0ca4\u0cb5\u0cc6.',
    'Your catch, your customers.':'\u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0cae\u0cc0\u0ca8\u0cbf\u0ca8 \u0cb9\u0cbf\u0ca1\u0cbf\u0ca4, \u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0c97\u0cbe\u0cb9\u0c95\u0cb0\u0cc1.','Good to have you back.':'\u0ca8\u0cbf\u0cae\u0ccd\u0cae\u0ca8\u0ccd\u0ca8\u0cc1 \u0cae\u0ca4\u0ccd\u0ca4\u0cc6 \u0ca8\u0ccb\u0ca1\u0cbf\u0ca6\u0cc1 \u0c96\u0cc1\u0cb7\u0cbf.','A local marketplace that brings fishers and customers closer, one fresh catch at a time.':'\u0cb8\u0ccd\u0ca5\u0cb3\u0cc0\u0caf \u0cae\u0cbe\u0cb0\u0cc1\u0c95\u0c9f\u0ccd\u0c9f\u0cc6\u0caf\u0cc1 \u0cae\u0cc0\u0ca8\u0cc1\u0c97\u0cbe\u0cb0\u0cb0\u0ca8\u0ccd\u0ca8\u0cc1 \u0cae\u0ca4\u0ccd\u0ca4\u0cc1 \u0c97\u0cbe\u0cb9\u0c95\u0cb0\u0ca8\u0ccd\u0ca8\u0cc1 \u0cb9\u0ca4\u0ccd\u0ca4\u0cbf\u0cb0\u0c95\u0ccd\u0c95\u0cc6 \u0ca4\u0cb0\u0cc1\u0ca4\u0ccd\u0ca4\u0ca6\u0cc6.','Choose ?Mixed Fish? when listing a variety together.':'\u0cb5\u0cbf\u0cb5\u0cbf\u0ca7 \u0cae\u0cc0\u0ca8\u0cc1\u0c97\u0cb3\u0ca8\u0ccd\u0ca8\u0cc1 \u0c92\u0c9f\u0ccd\u0c9f\u0cbe\u0c97\u0cbf \u0cb9\u0cbe\u0c95\u0cc1\u0cb5\u0cbe\u0c97 "Mixed Fish" \u0c86\u0caf\u0ccd\u0c95\u0cc6 \u0cae\u0cbe\u0ca1\u0cbf.'
  });
  const inverseTranslations = Object.fromEntries(Object.entries(translations).map(([en,kn])=>[kn,en]));
  function applyLanguage() {
    const kn=uiKannada(); document.documentElement.lang=kn?'kn':'en';
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node; while(node=walker.nextNode()) { const value=node.nodeValue, trimmed=value.trim(); if(!trimmed) continue; const translated=kn?translations[trimmed]:inverseTranslations[trimmed]; if(translated) node.nodeValue=value.replace(trimmed,translated); }
    const attrs={placeholder:{'Search fish, e.g. sardines':'\u0cae\u0cc0\u0ca8\u0cc1 \u0cb9\u0cc1\u0ca1\u0cc1\u0c95\u0cbf','e.g. Sardines or Mixed Fish':'\u0c89\u0ca6\u0cbe: \u0cac\u0cc2\u0ca4\u0cbe\u0caf\u0cbf \u0c85\u0ca5\u0cb5\u0cbe \u0cae\u0cbf\u0cb6\u0ccd\u0cb0 \u0cae\u0cc0\u0ca8\u0cc1','Write a message\u2026':'\u0cb8\u0c82\u0ca6\u0cc7\u0cb6 \u0cac\u0cb0\u0cc6\u0caf\u0cbf?'}};
    document.querySelectorAll('[placeholder]').forEach(el=>{ if(!el.dataset.enPlaceholder) el.dataset.enPlaceholder=el.placeholder; const value=el.dataset.enPlaceholder; el.placeholder=kn?(attrs.placeholder[value]||value):value; });
    const toggle=$('#language-toggle'); if(toggle) toggle.textContent=kn?'English':'\u0c95\u0ca8\u0ccd\u0ca8\u0ca1';
  }
  $('#language-toggle')?.addEventListener('click',()=>{localStorage.setItem('coastal-language',uiKannada()?'en':'kn');applyLanguage();});
  applyLanguage();
})();

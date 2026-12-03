function doPost(request) {
  const reply = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
  const lock = LockService.getScriptLock()
  try {
    const {code,events} = JSON.parse(request.postData.contents)
    const props = PropertiesService.getScriptProperties()
    if (!code || code !== props.getProperty('USER_CODE') || !Array.isArray(events) || events.length > 50) return reply({ok:false})
    lock.waitLock(20000)
    const sheetId = props.getProperty('SHEET_ID')
    const book = sheetId ? SpreadsheetApp.openById(sheetId) : SpreadsheetApp.getActiveSpreadsheet()
    if (!book) return reply({ok:false})
    const sheet = book.getSheetByName('Progreso') || book.insertSheet('Progreso')
    const saved = new Map()
    if (sheet.getLastRow()) for (const [line] of sheet.getRange(1,1,sheet.getLastRow(),1).getValues()) {
      const event = JSON.parse(line)
      saved.set(event.id,event)
    }
    const rows = []
    for (const e of events) {
      if (typeof e.id !== 'string' || !Array.isArray(e.rows)) return reply({ok:false})
      if (!saved.has(e.id)) {
        rows.push([JSON.stringify(e)])
        saved.set(e.id,e)
      }
    }
    if (rows.length) sheet.getRange(sheet.getLastRow()+1,1,rows.length,1).setValues(rows)
    SpreadsheetApp.flush()
    return reply({ok:true,events:Array.from(saved.values())})
  } catch (err) { return reply({ok:false}) }
  finally { if (lock.hasLock()) lock.releaseLock() }
}

import { NextRequest, NextResponse } from 'next/server'
import { getSheets, SPREADSHEET_ID } from '../../../lib/sheets'

export async function GET() {
  try {
    console.log('Testing Google Sheets connection...')
    console.log('SPREADSHEET_ID:', SPREADSHEET_ID)
    
    const sheets = await getSheets()
    console.log('Sheets API initialized successfully')
    
    // Test basic access to the spreadsheet
    const response = await sheets.spreadsheets.get({
      spreadsheetId: SPREADSHEET_ID,
    })
    
    console.log('Spreadsheet found:', response.data.properties?.title)
    console.log('Available sheets:', response.data.sheets?.map(s => s.properties?.title))
    
    return NextResponse.json({
      success: true,
      spreadsheetTitle: response.data.properties?.title,
      availableSheets: response.data.sheets?.map(s => s.properties?.title),
      message: 'Google Sheets connection successful!'
    })
    
  } catch (error: any) {
    console.error('Google Sheets test failed:', error)
    
    return NextResponse.json({
      success: false,
      error: error.message,
      details: {
        code: error.code,
        status: error.status,
        spreadsheetId: SPREADSHEET_ID
      },
      message: 'Google Sheets connection failed. Check your credentials and spreadsheet ID.'
    }, { status: 500 })
  }
}

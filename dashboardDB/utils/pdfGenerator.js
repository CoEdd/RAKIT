import PDFDocument from 'pdfkit';

export function generateReportPDF(reportData) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      const primaryColor = '#2E86C1';
      const accentColor = '#AED6F1';
      const textColor = '#1B2631';

      // Header Bar
      doc.rect(0, 0, doc.page.width, 80).fill(primaryColor);
      doc.fillColor('white').fontSize(22).text('Medical Consultation Report', 50, 30, { align: 'center' });
      doc.y = 100;
      doc.fillColor(textColor);

      // Patient Information
      doc.fontSize(16).fillColor(primaryColor).text('Patient Information', 50, doc.y);
      doc.moveDown(0.5);

      const patientBoxY = doc.y;
      doc.rect(50, patientBoxY, doc.page.width - 100, 90).fillOpacity(0.1).fill(accentColor).fillOpacity(1);

      doc.fontSize(12).fillColor(textColor)
        .text(`Name: ${reportData.patient.name}`, 60, patientBoxY + 10)
        .text(`Email: ${reportData.patient.email}`, 60, patientBoxY + 30);
      
      if (reportData.patient.age) {
        doc.text(`Age: ${reportData.patient.age} years`, 60, patientBoxY + 50);
      }
      if (reportData.patient.gender) {
        doc.text(`Gender: ${reportData.patient.gender}`, 60, patientBoxY + 70);
      }

      doc.y = patientBoxY + 100;

      // Vitals Section
      doc.fontSize(16).fillColor(primaryColor).text('Vital Signs & Measurements', 50, doc.y);
      doc.moveDown(0.5);

      const vitalsBoxY = doc.y;
      doc.rect(50, vitalsBoxY, doc.page.width - 100, 140).fillOpacity(0.1).fill('#D6EAF8').fillOpacity(1);

      let vitalsTextY = vitalsBoxY + 10;
      doc.fontSize(12).fillColor(textColor);

      const { vitals } = reportData.session;
      if (vitals.height_cm) {
        doc.text(`Height: ${vitals.height_cm} cm`, 60, vitalsTextY);
        vitalsTextY += 20;
      }
      if (vitals.weight_kg) {
        doc.text(`Weight: ${vitals.weight_kg} kg`, 60, vitalsTextY);
        vitalsTextY += 20;
      }
      if (vitals.systolic_bp && vitals.diastolic_bp) {
        doc.text(`Blood Pressure: ${vitals.systolic_bp}/${vitals.diastolic_bp} mmHg`, 60, vitalsTextY);
        vitalsTextY += 20;
      }
      if (vitals.heart_rate) {
        doc.text(`Heart Rate: ${vitals.heart_rate} bpm`, 60, vitalsTextY);
        vitalsTextY += 20;
      }
      if (vitals.spo2) {
        doc.text(`SpO₂: ${vitals.spo2}%`, 60, vitalsTextY);
        vitalsTextY += 20;
      }

      doc.y = vitalsBoxY + 150;

      // AI Summary
      if (reportData.session.summary) {
        doc.fontSize(16).fillColor(primaryColor).text('Consultation Summary', 50, doc.y);
        doc.moveDown(0.5);

        const summaryBoxY = doc.y;
        const summaryText = reportData.session.summary;
        
        const summaryHeight = doc.heightOfString(summaryText, {
          width: doc.page.width - 120,
          align: 'left'
        }) + 20;

        doc.rect(50, summaryBoxY, doc.page.width - 100, summaryHeight)
          .fillOpacity(0.1).fill('#EBF5FB').fillOpacity(1);

        doc.fontSize(12).fillColor(textColor)
          .text(summaryText, 60, summaryBoxY + 10, {
            width: doc.page.width - 120,
            align: 'left'
          });

        doc.y = summaryBoxY + summaryHeight + 20;
      }

      // Notes
      if (reportData.session.notes) {
        doc.fontSize(16).fillColor(primaryColor).text('Additional Notes', 50, doc.y);
        doc.moveDown(0.5);

        const notesBoxY = doc.y;
        const notesHeight = doc.heightOfString(reportData.session.notes, {
          width: doc.page.width - 120
        }) + 20;

        doc.rect(50, notesBoxY, doc.page.width - 100, notesHeight)
          .fillOpacity(0.1).fill('#F4F6F7').fillOpacity(1);

        doc.fontSize(11).fillColor(textColor)
          .text(reportData.session.notes, 60, notesBoxY + 10, {
            width: doc.page.width - 120
          });

        doc.y = notesBoxY + notesHeight + 20;
      }

      // Divider
      doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y)
        .strokeColor(primaryColor).lineWidth(1).stroke();
      doc.y += 20;

      // Footer
      doc.fontSize(10).fillColor('#555')
        .text('This is an automatically generated report.', 50, doc.y, { align: 'center' });
      doc.y += 15;
      doc.text(`Report ID: ${reportData.id}`, 50, doc.y, { align: 'center' });
      doc.y += 15;
      doc.text(`Session Date: ${new Date(reportData.session.date).toLocaleString()}`, 50, doc.y, { align: 'center' });
      doc.y += 15;
      doc.text(`Generated on: ${new Date().toLocaleString()}`, 50, doc.y, { align: 'center' });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

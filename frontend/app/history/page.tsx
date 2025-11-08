"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from 'next/navigation';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';

interface Session {
  sessionId: string;
  createdAt: string;
  vitals: {
    height_cm?: number;
    weight_kg?: number;
    systolic_bp?: number;
    diastolic_bp?: number;
    heart_rate?: number;
    spo2?: number;
  };
  aiSummary?: string;
  summaryStatus?: string;
}

interface PatientHistory {
  email: string;
  name: string;
  gender?: string;
  age?: number;
  sessions: Session[];
}

export default function HistoryPage() {
  const searchParams = useSearchParams();
  const [patientData, setPatientData] = useState<PatientHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const patientId = searchParams.get("patientId");

    if (!patientId) {
      setError("Missing patient ID in URL");
      setLoading(false);
      return;
    }

    async function fetchPatientHistory() {
      try {
        const res = await fetch(`http://localhost:4000/api/patient/${patientId}/history`);
        if (!res.ok) throw new Error(`Patient history not found or server error`);
        const data = await res.json();
        setPatientData(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchPatientHistory();
  }, [searchParams]);

  if (loading) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Loading patient history...</div></div>;
  if (error) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-red-600">Error: {error}</div></div>;
  if (!patientData) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Patient not found</div></div>;

  // Prepare data for charts
  const vitalsData = patientData.sessions.map(session => ({
    date: new Date(session.createdAt).toLocaleDateString(),
    spo2: session.vitals.spo2,
    heartRate: session.vitals.heart_rate,
    systolic: session.vitals.systolic_bp,
    diastolic: session.vitals.diastolic_bp,
    weight: session.vitals.weight_kg
  }));

  // Calculate session frequency by month
  const sessionsByMonth: { [key: string]: number } = {};
  patientData.sessions.forEach(session => {
    const monthYear = new Date(session.createdAt).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short' 
    });
    sessionsByMonth[monthYear] = (sessionsByMonth[monthYear] || 0) + 1;
  });

  const sessionFrequencyData = Object.entries(sessionsByMonth).map(([month, count]) => ({
    month,
    sessions: count
  }));

  // Calculate averages
  const validSessions = patientData.sessions.filter(s => s.vitals);
  const averages = {
    spo2: Math.round(validSessions.reduce((acc, d) => acc + (d.vitals.spo2 || 0), 0) / validSessions.filter(s => s.vitals.spo2).length) || 0,
    heartRate: Math.round(validSessions.reduce((acc, d) => acc + (d.vitals.heart_rate || 0), 0) / validSessions.filter(s => s.vitals.heart_rate).length) || 0,
    systolic: Math.round(validSessions.reduce((acc, d) => acc + (d.vitals.systolic_bp || 0), 0) / validSessions.filter(s => s.vitals.systolic_bp).length) || 0,
    weight: Math.round(validSessions.reduce((acc, d) => acc + (d.vitals.weight_kg || 0), 0) / validSessions.filter(s => s.vitals.weight_kg).length) || 0
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center">
      <div className="w-full max-w-[1400px] bg-white rounded-lg shadow-lg p-8">
        {/* Header */}
        <div className="bg-[#2E86C1] text-white rounded-t-lg px-8 py-6 shadow-lg">
          <h1 className="text-3xl font-bold text-center">Patient History</h1>
          <p className="text-center text-blue-100 mt-2">
            {patientData.name} ({patientData.email})
            {patientData.age && ` • ${patientData.age} years`}
            {patientData.gender && ` • ${patientData.gender}`}
          </p>
        </div>

        <div className="space-y-24 mt-24">
          {/* Summary Stats */}
          <div className="grid grid-cols-4 gap-8">
            <div className="bg-white rounded-lg shadow-lg p-6 border-t-4 border-[#2E86C1]">
              <h3 className="text-gray-600 text-sm font-medium">Total Sessions</h3>
              <p className="text-3xl font-bold text-[#2E86C1] mt-12">{patientData.sessions.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow-lg p-6 border-t-4 border-[#2E86C1]">
              <h3 className="text-gray-600 text-sm font-medium">Avg SpO2</h3>
              <p className="text-3xl font-bold text-[#2E86C1] mt-12">{averages.spo2 || 'N/A'}%</p>
            </div>
            <div className="bg-white rounded-lg shadow-lg p-6 border-t-4 border-[#2E86C1]">
              <h3 className="text-gray-600 text-sm font-medium">Avg Heart Rate</h3>
              <p className="text-3xl font-bold text-[#2E86C1] mt-12">{averages.heartRate || 'N/A'} bpm</p>
            </div>
            <div className="bg-white rounded-lg shadow-lg p-6 border-t-4 border-[#2E86C1]">
              <h3 className="text-gray-600 text-sm font-medium">Avg Weight</h3>
              <p className="text-3xl font-bold text-[#2E86C1] mt-12">{averages.weight || 'N/A'} kg</p>
            </div>
          </div>

          {/* Session Frequency */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1] mt-40">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-4">Session Frequency</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionFrequencyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E9" />
                  <XAxis dataKey="month" stroke="#1B2631" />
                  <YAxis allowDecimals={false} stroke="#1B2631" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="sessions" fill="#5DADE2" name="Sessions" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* SpO2 Trends */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1]">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-4">SpO2 Trends</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={vitalsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E9" />
                  <XAxis dataKey="date" stroke="#1B2631" />
                  <YAxis domain={[90, 100]} stroke="#1B2631" />
                  <Tooltip />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="spo2" 
                    stroke="#2E86C1" 
                    name="SpO2 (%)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#2E86C1" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Heart Rate Trends */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1]">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-4">Heart Rate Trends</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={vitalsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E9" />
                  <XAxis dataKey="date" stroke="#1B2631" />
                  <YAxis stroke="#1B2631" />
                  <Tooltip />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="heartRate" 
                    stroke="#82ca9d" 
                    name="Heart Rate (bpm)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#82ca9d" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Blood Pressure Trends */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1]">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-4">Blood Pressure Trends</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={vitalsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E9" />
                  <XAxis dataKey="date" stroke="#1B2631" />
                  <YAxis stroke="#1B2631" />
                  <Tooltip />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="systolic" 
                    stroke="#ff7300" 
                    name="Systolic (mmHg)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#ff7300" }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="diastolic" 
                    stroke="#0088fe" 
                    name="Diastolic (mmHg)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#0088fe" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Weight Trends */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1]">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-4">Weight Trends</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={vitalsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E9" />
                  <XAxis dataKey="date" stroke="#1B2631" />
                  <YAxis stroke="#1B2631" />
                  <Tooltip />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="weight" 
                    stroke="#9b59b6" 
                    name="Weight (kg)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#9b59b6" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Session List */}
          <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-[#2E86C1]">
            <h2 className="text-xl font-semibold text-[#2E86C1] mb-6">Session Timeline</h2>
            
            {/* Timeline */}
            <div className="relative">
              {/* Vertical Line */}
              <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#2E86C1] to-blue-200"></div>
              
              {/* Timeline Items */}
              <div className="space-y-8">
                {patientData.sessions.map((session, index) => {
                  // Parse AI summary to get risk level
                  let riskLevel = 'Unknown';
                  let riskColor = 'bg-gray-400';
                  
                  if (session.aiSummary) {
                    const lines = session.aiSummary.split('\n');
                    const riskLine = lines.find(line => line.includes('Risk Level:'));
                    if (riskLine) {
                      const risk = riskLine.replace('Risk Level:', '').trim().toLowerCase();
                      if (risk.includes('low')) {
                        riskLevel = 'Low';
                        riskColor = 'bg-green-500';
                      } else if (risk.includes('intermediate') || risk.includes('medium')) {
                        riskLevel = 'Intermediate';
                        riskColor = 'bg-yellow-500';
                      } else if (risk.includes('high')) {
                        riskLevel = 'High';
                        riskColor = 'bg-red-500';
                      }
                    }
                  }
                  
                  return (
                    <div key={session.sessionId} className="relative pl-20">
                      {/* Timeline Dot */}
                      <div className={`absolute left-5 top-13 w-7 h-7 rounded-full ${riskColor} border-4 border-white shadow-lg z-10 flex items-center justify-center`}>
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      </div>
                      
                      {/* Session Card */}
                      <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200 hover:shadow-lg transition-all duration-300 group">
                        {/* Header */}
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <div className="flex items-center gap-3">
                              <h3 className="text-lg font-semibold text-[#1B2631]">
                                {new Date(session.createdAt).toLocaleDateString('en-US', { 
                                  weekday: 'long',
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric' 
                                })}
                              </h3>
                              <span className={`text-xs px-3 py-1 rounded-full font-medium ${
                                riskLevel === 'Low' ? 'bg-green-100 text-green-700' :
                                riskLevel === 'Intermediate' ? 'bg-yellow-100 text-yellow-700' :
                                riskLevel === 'High' ? 'bg-red-100 text-red-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {riskLevel} Risk
                              </span>
                            </div>
                            <p className="text-sm text-gray-500 mt-1">
                              {new Date(session.createdAt).toLocaleTimeString('en-US', { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </p>
                          </div>
                          
                          {/* Status Badge */}
                          {session.summaryStatus && (
                            <span className={`text-xs px-3 py-1 rounded-full ${
                              session.summaryStatus === 'completed' ? 'bg-green-100 text-green-700' :
                              session.summaryStatus === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {session.summaryStatus}
                            </span>
                          )}
                        </div>
                        
                        {/* Vitals Quick View */}
                        <div className="grid grid-cols-5 gap-4 mb-4 pb-4 border-b border-blue-200">
                          {session.vitals.spo2 && (
                            <div className="text-center">
                              <p className="text-xs text-gray-600 mb-1">SpO2</p>
                              <p className="text-lg font-bold text-[#2E86C1]">{session.vitals.spo2}%</p>
                            </div>
                          )}
                          {session.vitals.heart_rate && (
                            <div className="text-center">
                              <p className="text-xs text-gray-600 mb-1">Heart Rate</p>
                              <p className="text-lg font-bold text-[#2E86C1]">{session.vitals.heart_rate} bpm</p>
                            </div>
                          )}
                          {session.vitals.systolic_bp && session.vitals.diastolic_bp && (
                            <div className="text-center">
                              <p className="text-xs text-gray-600 mb-1">BP</p>
                              <p className="text-lg font-bold text-[#2E86C1]">{session.vitals.systolic_bp}/{session.vitals.diastolic_bp}</p>
                            </div>
                          )}
                          {session.vitals.weight_kg && (
                            <div className="text-center">
                              <p className="text-xs text-gray-600 mb-1">Weight</p>
                              <p className="text-lg font-bold text-[#2E86C1]">{session.vitals.weight_kg} kg</p>
                            </div>
                          )}
                          {session.vitals.height_cm && (
                            <div className="text-center">
                              <p className="text-xs text-gray-600 mb-1">Height</p>
                              <p className="text-lg font-bold text-[#2E86C1]">{session.vitals.height_cm} cm</p>
                            </div>
                          )}
                        </div>
                        
                        {/* AI Summary Preview */}
                        {session.aiSummary && (
                          <div className="mb-4">
                            <p className="text-sm text-gray-700 line-clamp-2">
                              {session.aiSummary.split('\n').find(line => !line.includes('Risk Level') && !line.includes('Doctor Consultation') && !line.includes('---') && !line.includes('Summary:') && line.trim() !== '')}
                            </p>
                          </div>
                        )}
                        
                        {/* Action Button */}
                        <div className="flex justify-end">
                          <a 
                            href={`/report?session=${session.sessionId}`}
                            className="bg-[#2E86C1] text-white px-6 py-2 rounded-md hover:bg-[#2874A6] transition-colors text-sm font-medium inline-flex items-center gap-2 group-hover:shadow-md"
                          >
                            <span>View Full Report</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </a>
                        </div>
                      </div>
                      
                      {/* Connection Line to Next Item */}
                      {index < patientData.sessions.length - 1 && (
                        <div className="absolute left-8 top-full w-0.5 h-8 bg-gradient-to-b from-blue-300 to-transparent"></div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
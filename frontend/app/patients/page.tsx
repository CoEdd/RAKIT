"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Patient {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
}

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPatients() {
      try {
        const res = await fetch('http://localhost:4000/api/patient');
        if (!res.ok) throw new Error('Failed to fetch patients');
        const data = await res.json();
        setPatients(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load patients');
      } finally {
        setLoading(false);
      }
    }

    fetchPatients();
  }, []);

  if (loading) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Loading patients...</div></div>;
  if (error) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-red-600">Error: {error}</div></div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center">
      <div className="w-full max-w-[900px] bg-white rounded-lg shadow-lg p-8">
        {/* Header */}
        <div className="bg-[#2E86C1] text-white rounded-t-lg px-8 py-6 shadow-lg">
          <h1 className="text-3xl font-bold text-center">Patient Directory</h1>
          <p className="text-center text-blue-100 mt-2">RAKIT Medical System</p>
        </div>
        
        {/* Content */}
        <div className="bg-white rounded-b-lg shadow-lg p-8">
          <div className="grid gap-6">
            {patients.map(patient => (
              <div key={patient._id} className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200 hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-semibold text-[#1B2631]">{patient.name}</h2>
                    <p className="text-gray-600 mt-1">{patient.email}</p>
                    <p className="text-sm text-gray-500 mt-2">
                      Registered: {new Date(patient.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <Link 
                      href={`/history?patientId=${patient._id}`}
                      className="bg-[#2E86C1] text-white px-6 py-2 rounded-md hover:bg-[#2874A6] transition-colors inline-block"
                    >
                      View History
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
import { useState, useEffect } from 'react';
import { mockEnergyToken, mockGenerationRecords } from '../data/mockData';
import { EnergyToken, GenerationRecord } from '../types';

export function useLiveData() {
  const [token, setToken] = useState<EnergyToken>(mockEnergyToken);
  const [records, setRecords] = useState<GenerationRecord[]>(mockGenerationRecords);
  const [lastBlock, setLastBlock] = useState(18_342_100);

  useEffect(() => {
    const interval = setInterval(() => {
      const hour = new Date().getHours();
      // Solo genera energía si hay luz solar simulada
      const isSunny = hour >= 6 && hour <= 20;
      const newKwh = isSunny ? Math.round(Math.random() * 8 * 10) / 10 : 0;

      if (newKwh > 0) {
        setToken((prev) => ({
          ...prev,
          balance: Math.round((prev.balance + newKwh) * 10) / 10,
          totalMinted: Math.round((prev.totalMinted + newKwh) * 10) / 10,
          lastUpdated: Date.now(),
        }));

        const newRecord: GenerationRecord = {
          id: records.length + 1,
          timestamp: Date.now(),
          kwh: newKwh,
          source: 'Solar',
          weather: 'Sunny',
          temperature: 22 + Math.random() * 5,
        };
        setRecords((prev) => [...prev, newRecord]);
      }

      setLastBlock((prev) => prev + Math.floor(Math.random() * 3 + 1));
    }, 8000);

    return () => clearInterval(interval);
  }, [records.length]);

  return { token, records, lastBlock };
}

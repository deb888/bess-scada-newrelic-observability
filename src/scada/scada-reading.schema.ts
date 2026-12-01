import { Schema, Document } from 'mongoose';

export interface ScadaReading extends Document {
  duid: string;
  timestamp: Date;
  powerMw: number;
  socPct: number;
  status: string;
}

export const ScadaReadingSchema = new Schema<ScadaReading>(
  {
    duid: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, index: true },
    powerMw: { type: Number, required: true },
    socPct: { type: Number, required: true },
    status: { type: String, required: true },
  },
  { collection: 'scada_readings' },
);

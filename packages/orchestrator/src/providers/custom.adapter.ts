import { AIProvider, AIResponse } from "./types";

export abstract class CustomAdapter implements AIProvider {
  abstract readonly name: string;

  abstract complete(prompt: string): Promise<AIResponse>;
}
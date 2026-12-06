import api from './api';
import { CodingLanguage, SnippetResponse } from "../types";


export const fetchCodeSnippet = async (language: CodingLanguage): Promise<SnippetResponse> => {
  const response = await api.get<SnippetResponse>('/api/snippets/random', {
    params: { language }
  });
  return response.data;
};

// Built-in snippets so a failed fetch degrades to offline practice instead of a dead end.
export const OFFLINE_SNIPPETS: Record<CodingLanguage, string> = {
  [CodingLanguage.JAVASCRIPT]: 'function greet(name) {\n  return `Hello, ${name}!`;\n}',
  [CodingLanguage.PYTHON]: 'def greet(name):\n    return f"Hello, {name}!"',
  [CodingLanguage.CPP]: '#include <iostream>\nint main() {\n  std::cout << "Hello";\n  return 0;\n}',
  [CodingLanguage.JAVA]: 'class Main {\n  public static void main(String[] args) {\n    System.out.println("Hi");\n  }\n}',
  [CodingLanguage.GO]: 'package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hi")\n}',
  [CodingLanguage.RUST]: 'fn main() {\n  println!("Hi");\n}',
};


export const fetchFeedback = async (mistakes: number, wpm: number, accuracy: number): Promise<string> => {
    // Generate simple local feedback or hit an endpoint if exists
    if (accuracy >= 98 && wpm > 60) return "Outstanding! You're coding at the speed of thought.";
    if (accuracy >= 95) return "Great accuracy! Speed will come naturally.";
    if (wpm > 80 && accuracy < 90) return "Fast, but focus on precision.";
    if (mistakes > 10) return "Too many bugs in this run! Slow down.";
    return "Good effort. Keep practicing!";
};

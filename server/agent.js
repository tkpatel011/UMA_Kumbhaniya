/**
 * UMA Kumbhaniya — Agent Adapter (delegates to unified tasteai-core)
 */

const { runLLMCompletion, buildSystemPrompt } = require('./tasteai-core');

module.exports = {
  runOpenAIAgent: runLLMCompletion,
  runLlamaAgent: runLLMCompletion,
  buildSystemPrompt
};

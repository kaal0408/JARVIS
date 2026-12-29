
// Greeting
if (
  /^(hi|hii|hiii|hello|hey|hi jarvis|hello jarvis|hey jarvis)[\s!.?]*$/i.test(command) ||
  /^(नमस्ते|नमस्कार|हेलो|हाय)[\s!.?]*$/i.test(command)
) {
  respond(translations[lang].hello);
  return;
}

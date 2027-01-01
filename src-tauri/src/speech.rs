//! Turns streaming AI text into short sentences that sound good when read aloud.
//! Pure logic, no Windows code, so it is easy to test.
//! Code blocks are skipped, markdown marks are removed, and web links are spoken as "link".

pub struct Splitter {
    buf: String,
    in_code: bool,
}

impl Splitter {
    pub fn new() -> Self {
        Splitter { buf: String::new(), in_code: false }
    }

    /// Feed a piece of streamed text. Returns the sentences that are now complete.
    pub fn push(&mut self, chunk: &str) -> Vec<String> {
        self.buf.push_str(chunk);
        self.drain(false)
    }

    /// Call when the answer is finished. Returns whatever is left.
    pub fn finish(&mut self) -> Vec<String> {
        self.drain(true)
    }

    fn drain(&mut self, last: bool) -> Vec<String> {
        let mut out = Vec::new();
        loop {
            if self.in_code {
                if let Some(i) = self.buf.find("```") {
                    self.buf.drain(..i + 3);
                    self.in_code = false;
                    continue;
                }
                // skip the code itself, but keep a possible half-written fence
                let keep = tail_ticks(&self.buf);
                let cut = self.buf.len() - keep;
                self.buf.drain(..cut);
                if last {
                    self.buf.clear();
                }
                break;
            }
            match self.buf.find("```") {
                Some(i) => {
                    let before: String = self.buf.drain(..i).collect();
                    self.buf.drain(..3);
                    let (s, _) = split_sentences(&before, true);
                    out.extend(s);
                    self.in_code = true;
                }
                None => {
                    let keep = if last { 0 } else { tail_ticks(&self.buf) };
                    let cut = self.buf.len() - keep;
                    let text: String = self.buf.drain(..cut).collect();
                    let (s, rest) = split_sentences(&text, last);
                    out.extend(s);
                    self.buf.insert_str(0, &rest);
                    break;
                }
            }
        }
        out
    }
}

fn tail_ticks(s: &str) -> usize {
    s.bytes().rev().take_while(|b| *b == b'`').count().min(2)
}

fn is_end_mark(c: char) -> bool {
    matches!(c, '.' | '!' | '?' | '…')
}

/// Splits text into finished sentences. Returns them with the unfinished tail.
fn split_sentences(text: &str, last: bool) -> (Vec<String>, String) {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut out = Vec::new();
    let mut start = 0usize;

    for (i, &(pos, c)) in chars.iter().enumerate() {
        let next = chars.get(i + 1).map(|x| x.1);
        let boundary = if c == '\n' {
            true
        } else if is_end_mark(c) {
            match next {
                Some(n) => n.is_whitespace(), // "3.5" is not the end of a sentence
                None => last,
            }
        } else {
            false
        };
        if boundary {
            let end = pos + c.len_utf8();
            let s = clean(&text[start..end]);
            if !s.is_empty() {
                out.push(s);
            }
            start = end;
        }
    }

    let rest = &text[start..];
    if last {
        let s = clean(rest);
        if !s.is_empty() {
            out.push(s);
        }
        return (out, String::new());
    }

    // a very long sentence without an ending: speak the first part now
    if rest.chars().count() > 260 {
        let head: String = rest.chars().take(240).collect();
        if let Some(idx) = head.rfind(|c: char| c == ',' || c == ';' || c == ' ') {
            if idx > 60 {
                let s = clean(&rest[..idx + 1]);
                if !s.is_empty() {
                    out.push(s);
                }
                return (out, rest[idx + 1..].to_string());
            }
        }
    }
    (out, rest.to_string())
}

/// Makes one piece of text safe and pleasant to read aloud.
pub fn clean(s: &str) -> String {
    let mut t = String::new();
    for w in s.split_whitespace() {
        let lw = w.to_lowercase();
        if lw.starts_with("http://") || lw.starts_with("https://") || lw.starts_with("www.") {
            t.push_str("link ");
        } else {
            t.push_str(w);
            t.push(' ');
        }
    }
    let t: String = t
        .chars()
        .map(|c| if c == '—' || c == '–' { ' ' } else { c })
        .filter(|c| c.is_alphanumeric() || c.is_whitespace() || ".,!?;:'’\"()-%$&@/+=…".contains(*c))
        .collect();
    let t = t.trim().trim_start_matches(|c: char| c == '-' || c.is_whitespace()).to_string();
    let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
    if t.chars().any(|c| c.is_alphanumeric()) { t } else { String::new() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_as_text_streams_in() {
        let mut s = Splitter::new();
        assert_eq!(s.push("Hello there. How are"), vec!["Hello there."]);
        assert!(s.push(" you").is_empty());
        assert_eq!(s.push("? Fine."), vec!["How are you?"]);
        assert_eq!(s.finish(), vec!["Fine."]);
    }

    #[test]
    fn decimals_do_not_end_a_sentence() {
        let mut s = Splitter::new();
        assert!(s.push("It is 3.5 degrees").is_empty());
        assert_eq!(s.push(" outside. Cold."), vec!["It is 3.5 degrees outside."]);
        assert_eq!(s.finish(), vec!["Cold."]);
    }

    #[test]
    fn code_blocks_are_skipped() {
        let mut s = Splitter::new();
        let mut got = s.push("Here it is: ```rust\nfn main() {}\n``` Done");
        got.extend(s.push(" now."));
        got.extend(s.finish());
        assert_eq!(got, vec!["Here it is:", "Done now."]);
    }

    #[test]
    fn fence_split_across_chunks() {
        let mut s = Splitter::new();
        let mut got = s.push("Look: ``");
        got.extend(s.push("`x = 1`"));
        got.extend(s.push("`` After."));
        got.extend(s.finish());
        assert_eq!(got, vec!["Look:", "After."]);
    }

    #[test]
    fn markdown_and_links() {
        assert_eq!(clean("**Bold** and `code` text."), "Bold and code text.");
        assert_eq!(clean("See https://example.com/a now"), "See link now");
        assert_eq!(clean("- first item"), "first item");
        assert_eq!(clean("***"), "");
    }

    #[test]
    fn lines_become_sentences() {
        let mut s = Splitter::new();
        let got = s.push("- one\n- two\n");
        assert_eq!(got, vec!["one", "two"]);
    }
}
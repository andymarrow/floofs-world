// Where u.html asks for a shared collection (POST <url>/rest/v1/rpc/collection_of).
// This is the project's public (anon / publishable) key: it's made to be seen, and it can only call the
// functions in collect.sql, which check who is asking. Never put the secret or service_role key here.
export const SUPABASE_URL = 'https://tmjbumglslsyszxsetiq.supabase.co'
export const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRtamJ1bWdsc2xzeXN6eHNldGlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTAzNzQsImV4cCI6MjExMjc4NjM3NH0.88-ZOUPC_9Coe5p3d8CL8F5Mrpmx3ZLHWVr62qA26is'

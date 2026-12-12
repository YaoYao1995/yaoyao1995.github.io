# frozen_string_literal: true

require "jekyll"

# Both hosts render the same templates. Netlify provides these public build
# values without requiring a GitHub token or access to the Scholar secret.
Dir.chdir(File.expand_path("..", __dir__)) do
  config = Jekyll.configuration(
    "source" => Dir.pwd,
    "destination" => File.join(__dir__, "_site"),
    "url" => ENV.fetch("URL"),
    "github" => { "build_revision" => ENV.fetch("COMMIT_REF") },
    "scholar_source" => "/data/gs_data.json",
    "plugins" => %w[jekyll-feed jekyll-redirect-from jekyll-sitemap]
  )
  config["exclude"] += %w[_netlify _pages/includes automation docs Gemfile.lock run_server.sh images/yaoyao2.jpg]
  Jekyll::Site.new(config).process

  html = File.read(File.join(config["destination"], "index.html"))
  abort "Incomplete homepage" unless html.include?('id="research"') &&
                                     html.include?('data-source="/data/gs_data.json"')
end
